import { getUsAqiCategory } from '@/lib/aqi';
import { classifySuitability, DEFAULT_PROFILE, runRulesEngine } from '@/lib/rules-engine';
import {
  OpenMeteoAqResponseSchema,
  OpenMeteoGeocodeResponseSchema,
  OpenMeteoWeatherResponseSchema,
} from '@/lib/validation';
import type { AqiPayload, HourlyPoint, HouseholdProfile, LocationPoint } from '@/types';

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const GEOCODE_TTL_MS = 60 * 60 * 1000; // 1 hour
const REQUEST_TIMEOUT_MS = 8000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const aqiCache = new Map<string, CacheEntry<Omit<AqiPayload, 'rules'>>>();
const geocodeCache = new Map<string, CacheEntry<LocationPoint[]>>();
const inFlightAqi = new Map<string, Promise<Omit<AqiPayload, 'rules'>>>();
const inFlightGeocode = new Map<string, Promise<LocationPoint[]>>();

export function roundCoord(val: number): number {
  return Math.round(val * 100) / 100;
}

async function fetchJsonWithRetry(url: string, retries = 1): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`Upstream HTTP ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Upstream request failed');
}

export async function searchCities(query: string): Promise<LocationPoint[]> {
  const normalized = query.trim().toLowerCase();
  const cached = geocodeCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const existing = inFlightGeocode.get(normalized);
  if (existing) return existing;

  const task = (async () => {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.searchParams.set('name', query.trim());
    url.searchParams.set('count', '8');
    url.searchParams.set('language', 'en');
    url.searchParams.set('format', 'json');

    const raw = await fetchJsonWithRetry(url.toString(), 1);
    const parsed = OpenMeteoGeocodeResponseSchema.parse(raw);
    const results: LocationPoint[] = (parsed.results ?? []).map((item) => ({
      name: item.name,
      country: item.country,
      admin1: item.admin1,
      latitude: roundCoord(item.latitude),
      longitude: roundCoord(item.longitude),
      timezone: item.timezone,
    }));

    geocodeCache.set(normalized, { value: results, expiresAt: Date.now() + GEOCODE_TTL_MS });
    return results;
  })();

  inFlightGeocode.set(normalized, task);
  try {
    return await task;
  } finally {
    inFlightGeocode.delete(normalized);
  }
}

export async function fetchLiveAqiAndWeather(
  location: LocationPoint,
  profile: HouseholdProfile = DEFAULT_PROFILE,
): Promise<AqiPayload> {
  const lat = roundCoord(location.latitude);
  const lon = roundCoord(location.longitude);
  const cacheKey = `${lat},${lon}`;

  const cached = aqiCache.get(cacheKey);
  let basePayload: Omit<AqiPayload, 'rules'>;

  if (cached && cached.expiresAt > Date.now()) {
    basePayload = cached.value;
  } else {
    const existing = inFlightAqi.get(cacheKey);
    if (existing) {
      basePayload = await existing;
    } else {
      const task = (async (): Promise<Omit<AqiPayload, 'rules'>> => {
        const aqUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
        aqUrl.searchParams.set('latitude', String(lat));
        aqUrl.searchParams.set('longitude', String(lon));
        aqUrl.searchParams.set(
          'current',
          'us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide',
        );
        aqUrl.searchParams.set(
          'hourly',
          'us_aqi,european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone',
        );
        aqUrl.searchParams.set('timezone', 'auto');
        aqUrl.searchParams.set('forecast_days', '2');

        const wxUrl = new URL('https://api.open-meteo.com/v1/forecast');
        wxUrl.searchParams.set('latitude', String(lat));
        wxUrl.searchParams.set('longitude', String(lon));
        wxUrl.searchParams.set(
          'current',
          'temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation',
        );
        wxUrl.searchParams.set(
          'hourly',
          'temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation',
        );
        wxUrl.searchParams.set('timezone', 'auto');
        wxUrl.searchParams.set('forecast_days', '2');

        // Fetch Air Quality + Weather in parallel to avoid waterfalls
        const [aqRaw, wxRaw] = await Promise.all([
          fetchJsonWithRetry(aqUrl.toString(), 1),
          fetchJsonWithRetry(wxUrl.toString(), 1),
        ]);

        const aq = OpenMeteoAqResponseSchema.parse(aqRaw);
        const wx = OpenMeteoWeatherResponseSchema.parse(wxRaw);

        const currentUsAqi = aq.current?.us_aqi ?? aq.hourly.us_aqi?.[0] ?? 50;
        const currentEaqi = aq.current?.european_aqi ?? aq.hourly.european_aqi?.[0] ?? 25;
        const category = getUsAqiCategory(currentUsAqi);

        const wxIndexByTime = new Map<string, number>();
        wx.hourly.time.forEach((t, i) => wxIndexByTime.set(t, i));

        const nowMs = Date.now();
        const hourlyAll: HourlyPoint[] = aq.hourly.time.map((timeStr, idx) => {
          const wxIdx = wxIndexByTime.get(timeStr) ?? idx;
          const usAqi = aq.hourly.us_aqi?.[idx] ?? null;
          const hourLabel = timeStr.slice(11, 16) || '00:00';
          return {
            time: timeStr,
            hourLabel,
            usAqi,
            europeanAqi: aq.hourly.european_aqi?.[idx] ?? null,
            pm2_5: aq.hourly.pm2_5?.[idx] ?? null,
            pm10: aq.hourly.pm10?.[idx] ?? null,
            nitrogen_dioxide: aq.hourly.nitrogen_dioxide?.[idx] ?? null,
            ozone: aq.hourly.ozone?.[idx] ?? null,
            temperatureC: wx.hourly.temperature_2m?.[wxIdx] ?? null,
            humidityPct: wx.hourly.relative_humidity_2m?.[wxIdx] ?? null,
            windKmh: wx.hourly.wind_speed_10m?.[wxIdx] ?? null,
            precipitationMm: wx.hourly.precipitation?.[wxIdx] ?? null,
            suitability: classifySuitability(usAqi, DEFAULT_PROFILE),
            categoryKey: getUsAqiCategory(usAqi).key,
          };
        });

        // Start hourly series from the current hour forward (up to 48h)
        const startIdx = Math.max(
          0,
          hourlyAll.findIndex((h) => {
            const parsed = Date.parse(h.time);
            return Number.isFinite(parsed) && parsed >= nowMs - 3600_000;
          }),
        );
        const hourly = hourlyAll.slice(startIdx, startIdx + 48);

        const result: Omit<AqiPayload, 'rules'> = {
          location: {
            ...location,
            latitude: lat,
            longitude: lon,
            timezone: aq.timezone ?? location.timezone,
          },
          current: {
            usAqi: Math.round(currentUsAqi),
            europeanAqi: Math.round(currentEaqi),
            categoryKey: category.key,
            categoryLabel: category.label,
            pollutants: {
              pm2_5: aq.current?.pm2_5 ?? aq.hourly.pm2_5?.[startIdx] ?? null,
              pm10: aq.current?.pm10 ?? aq.hourly.pm10?.[startIdx] ?? null,
              nitrogen_dioxide:
                aq.current?.nitrogen_dioxide ?? aq.hourly.nitrogen_dioxide?.[startIdx] ?? null,
              ozone: aq.current?.ozone ?? aq.hourly.ozone?.[startIdx] ?? null,
              sulphur_dioxide: aq.current?.sulphur_dioxide ?? null,
              carbon_monoxide: aq.current?.carbon_monoxide ?? null,
            },
            temperatureC: wx.current?.temperature_2m ?? null,
            humidityPct: wx.current?.relative_humidity_2m ?? null,
            windKmh: wx.current?.wind_speed_10m ?? null,
            precipitationMm: wx.current?.precipitation ?? null,
          },
          hourly,
          fetchedAt: new Date().toISOString(),
          dataAsOf: aq.current?.time ?? hourly[0]?.time ?? new Date().toISOString(),
          source: 'open-meteo-cams',
          isDemo: false,
        };

        aqiCache.set(cacheKey, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
        return result;
      })();

      inFlightAqi.set(cacheKey, task);
      try {
        basePayload = await task;
      } finally {
        inFlightAqi.delete(cacheKey);
      }
    }
  }

  // Re-apply household-specific suitability & rules engine on top of cached readings
  const personalizedHourly = basePayload.hourly.map((h) => ({
    ...h,
    suitability: classifySuitability(h.usAqi, profile),
  }));

  const rules = runRulesEngine(
    basePayload.current.usAqi,
    basePayload.current.pollutants,
    personalizedHourly,
    basePayload.current.windKmh,
    basePayload.current.temperatureC,
    profile,
  );

  return {
    ...basePayload,
    hourly: personalizedHourly,
    rules,
  };
}
