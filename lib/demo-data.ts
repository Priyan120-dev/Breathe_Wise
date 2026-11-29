import { getUsAqiCategory } from '@/lib/aqi';
import { classifySuitability, DEFAULT_PROFILE, runRulesEngine } from '@/lib/rules-engine';
import type { AqiPayload, HourlyPoint, HouseholdProfile, LocationPoint } from '@/types';

export const DEMO_LOCATION: LocationPoint = {
  name: 'Lahore (Demo Winter Smog)',
  country: 'Pakistan',
  admin1: 'Punjab',
  latitude: 31.55,
  longitude: 74.34,
  timezone: 'Asia/Karachi',
};

/**
 * Representative winter-smog 48h dataset used ONLY when upstream Open-Meteo APIs fail.
 * Always clearly badged as "Demo data (not live)" in the UI.
 */
export function buildDemoAqiPayload(
  location: LocationPoint = DEMO_LOCATION,
  profile: HouseholdProfile = DEFAULT_PROFILE,
): AqiPayload {
  const now = new Date();
  const baseHour = new Date(now);
  baseHour.setMinutes(0, 0, 0);

  // Realistic winter-smog diurnal curve: high morning/night inversion, lower midday dip
  const curve = [
    185, 195, 205, 190, 175, 165, 170, 188, 196, 172, 148, 128,
    112, 105, 108, 118, 138, 162, 184, 202, 214, 210, 198, 190,
  ];

  const hourly: HourlyPoint[] = Array.from({ length: 48 }, (_, idx) => {
    const dt = new Date(baseHour.getTime() + idx * 3600_000);
    const hourOfDay = dt.getHours();
    const usAqi = curve[hourOfDay % 24] ?? 165;
    const pm25 = Math.round((usAqi * 0.52) * 10) / 10;
    const windKmh = hourOfDay >= 11 && hourOfDay <= 15 ? 9.5 : 4.2;
    const tempC = hourOfDay >= 11 && hourOfDay <= 16 ? 16 : 8;

    return {
      time: dt.toISOString(),
      hourLabel: `${String(hourOfDay).padStart(2, '0')}:00`,
      usAqi,
      europeanAqi: Math.min(120, Math.round(usAqi * 0.48)),
      pm2_5: pm25,
      pm10: Math.round(pm25 * 1.65 * 10) / 10,
      nitrogen_dioxide: hourOfDay >= 7 && hourOfDay <= 10 ? 54 : 36,
      ozone: hourOfDay >= 12 && hourOfDay <= 15 ? 48 : 22,
      temperatureC: tempC,
      humidityPct: hourOfDay >= 11 && hourOfDay <= 16 ? 58 : 82,
      windKmh,
      precipitationMm: 0,
      suitability: classifySuitability(usAqi, profile),
      categoryKey: getUsAqiCategory(usAqi).key,
    };
  });

  const currentHour = hourly[0]!;
  const currentUsAqi = currentHour.usAqi ?? 185;
  const pollutants = {
    pm2_5: currentHour.pm2_5,
    pm10: currentHour.pm10,
    nitrogen_dioxide: currentHour.nitrogen_dioxide,
    ozone: currentHour.ozone,
    sulphur_dioxide: 14.2,
    carbon_monoxide: 920,
  };

  const rules = runRulesEngine(
    currentUsAqi,
    pollutants,
    hourly,
    currentHour.windKmh,
    currentHour.temperatureC,
    profile,
  );

  return {
    location,
    current: {
      usAqi: currentUsAqi,
      europeanAqi: currentHour.europeanAqi ?? 88,
      categoryKey: getUsAqiCategory(currentUsAqi).key,
      categoryLabel: getUsAqiCategory(currentUsAqi).label,
      pollutants,
      temperatureC: currentHour.temperatureC,
      humidityPct: currentHour.humidityPct,
      windKmh: currentHour.windKmh,
      precipitationMm: 0,
    },
    hourly,
    fetchedAt: now.toISOString(),
    dataAsOf: baseHour.toISOString(),
    source: 'demo',
    isDemo: true,
    rules,
  };
}
