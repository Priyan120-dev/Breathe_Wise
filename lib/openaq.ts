import { z } from 'zod';
import { roundCoord } from '@/lib/openmeteo';
import { MAX_STATION_DISTANCE_KM } from '@/lib/source-comparison';
import type { StationReading } from '@/types';

const OPENAQ_TIMEOUT_MS = 8000;
const STATION_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_STATIONS_PROBED = 10;

interface StationCacheEntry {
  value: StationReading | null;
  expiresAt: number;
}

const stationCache = new Map<string, StationCacheEntry>();
const inFlightStation = new Map<string, Promise<StationReading | null>>();

const OpenAqLocationsSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string().nullable().optional(),
        distance: z.number().nullable().optional(),
        datetimeLast: z.object({ utc: z.string().optional() }).nullable().optional(),
        provider: z.object({ name: z.string().optional() }).optional(),
        sensors: z
          .array(
            z.object({
              id: z.number(),
              parameter: z.object({
                id: z.number(),
                name: z.string(),
                units: z.string(),
              }),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

const OpenAqLatestSchema = z.object({
  results: z
    .array(
      z.object({
        sensorsId: z.number().optional(),
        value: z.number().nullable().optional(),
        datetime: z
          .object({
            utc: z.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

async function fetchOpenAqJson(url: string, apiKey: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OPENAQ_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'X-API-Key': apiKey,
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`OpenAQ HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchNearestOpenAqStation(
  latitude: number,
  longitude: number,
): Promise<{ configured: boolean; station: StationReading | null }> {
  const apiKey = process.env.OPENAQ_API_KEY?.trim();
  if (!apiKey) {
    return { configured: false, station: null };
  }

  const lat = roundCoord(latitude);
  const lon = roundCoord(longitude);
  const cacheKey = `${lat},${lon}`;

  const cached = stationCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { configured: true, station: cached.value };
  }

  const existing = inFlightStation.get(cacheKey);
  if (existing) {
    return { configured: true, station: await existing };
  }

  const task = (async (): Promise<StationReading | null> => {
    const radiusMeters = MAX_STATION_DISTANCE_KM * 1000;
    const locUrl = new URL('https://api.openaq.org/v3/locations');
    locUrl.searchParams.set('parameters_id', '2');
    locUrl.searchParams.set('coordinates', `${lat},${lon}`);
    locUrl.searchParams.set('radius', String(radiusMeters));
    locUrl.searchParams.set('limit', '25');

    const rawLocs = await fetchOpenAqJson(locUrl.toString(), apiKey);
    const rawList = OpenAqLocationsSchema.parse(rawLocs).results ?? [];

    // Prefer stations with recent datetimeLast (active sensors), then nearest distance
    const locs = [...rawList].sort((a, b) => {
      const aMs = a.datetimeLast?.utc ? Date.parse(a.datetimeLast.utc) : 0;
      const bMs = b.datetimeLast?.utc ? Date.parse(b.datetimeLast.utc) : 0;
      const aRecent = Number.isFinite(aMs) && Date.now() - aMs <= 6 * 3_600_000 ? 1 : 0;
      const bRecent = Number.isFinite(bMs) && Date.now() - bMs <= 6 * 3_600_000 ? 1 : 0;
      if (aRecent !== bRecent) return bRecent - aRecent;
      return (a.distance ?? Infinity) - (b.distance ?? Infinity);
    });

    const candidateLocs = locs.slice(0, MAX_STATIONS_PROBED);
    for (const loc of candidateLocs) {
      const pm25Sensor = loc.sensors?.find(
        (s) => s.parameter.id === 2 || s.parameter.name.toLowerCase() === 'pm25',
      );
      if (!pm25Sensor) continue;

      const latestUrl = `https://api.openaq.org/v3/locations/${loc.id}/latest`;
      const rawLatest = await fetchOpenAqJson(latestUrl, apiKey);
      const latestResults = OpenAqLatestSchema.parse(rawLatest).results ?? [];
      const match = latestResults.find(
        (r) => r.sensorsId === pm25Sensor.id && typeof r.value === 'number',
      );
      if (!match || typeof match.value !== 'number' || !match.datetime?.utc) {
        continue;
      }

      const distanceKm =
        typeof loc.distance === 'number' && Number.isFinite(loc.distance)
          ? Math.round((loc.distance / 1000) * 10) / 10
          : 0;

      const reading: StationReading = {
        stationId: loc.id,
        stationName: loc.name?.trim() || `OpenAQ Station #${loc.id}`,
        provider: loc.provider?.name,
        distanceKm,
        pm2_5: Math.round(match.value * 10) / 10,
        units: pm25Sensor.parameter.units,
        measuredAt: match.datetime.utc,
      };
      stationCache.set(cacheKey, { value: reading, expiresAt: Date.now() + STATION_CACHE_TTL_MS });
      return reading;
    }

    stationCache.set(cacheKey, { value: null, expiresAt: Date.now() + STATION_CACHE_TTL_MS });
    return null;
  })();

  inFlightStation.set(cacheKey, task);
  try {
    const station = await task;
    return { configured: true, station };
  } finally {
    inFlightStation.delete(cacheKey);
  }
}
