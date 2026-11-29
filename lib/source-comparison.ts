import type { SourceComparison, StationReading } from '@/types';

/**
 * Heuristic maximum distance (km) from the selected point to a ground station.
 * Matches OpenAQ v3's maximum circular search radius of 25,000 meters.
 */
export const MAX_STATION_DISTANCE_KM = 25;

/**
 * Heuristic maximum age (hours) for a station measurement to be considered current.
 * Readings older than 3 hours are ignored so stale sensors do not skew current-hour advice.
 */
export const MAX_STATION_AGE_HOURS = 3;

/**
 * Heuristic absolute difference threshold (µg/m³) before flagging disagreement.
 * Avoids false "differ" alerts at low concentrations (e.g., 4 vs 8 µg/m³).
 */
export const AGREE_ABS_DIFF_UGM3 = 10;

/**
 * Heuristic relative difference threshold (%) before flagging disagreement.
 * Both absolute (> 10 µg/m³) and relative (> 25%) thresholds must be exceeded to flag "differ".
 */
export const AGREE_REL_DIFF_PCT = 25;

function isMicrogramsPerCubicMeter(units: string): boolean {
  const normalized = units.trim().toLowerCase().replace(/\s+/g, '');
  return normalized === 'µg/m³' || normalized === 'μg/m³' || normalized === 'ug/m3' || normalized === 'µg/m3';
}

/**
 * Pure function comparing Open-Meteo modelled PM2.5 (current hour) against
 * the nearest OpenAQ station's measured PM2.5 in µg/m³.
 */
export function compareSources(
  modelPm2_5: number | null | undefined,
  station: StationReading | null | undefined,
  nowMs = Date.now(),
): SourceComparison {
  const validModel =
    typeof modelPm2_5 === 'number' && Number.isFinite(modelPm2_5) && modelPm2_5 >= 0
      ? Math.round(modelPm2_5 * 10) / 10
      : null;

  if (!station) {
    return {
      status: 'model-only',
      modelPm2_5: validModel,
      stationPm2_5: null,
      absDiff: null,
      relDiffPct: null,
      stationHigher: false,
      stationName: null,
      distanceKm: null,
      measuredAt: null,
      reason: 'No nearby PM2.5 monitoring station data available.',
    };
  }

  if (
    typeof station.pm2_5 !== 'number' ||
    !Number.isFinite(station.pm2_5) ||
    station.pm2_5 < 0 ||
    !isMicrogramsPerCubicMeter(station.units)
  ) {
    return {
      status: 'model-only',
      modelPm2_5: validModel,
      stationPm2_5: null,
      absDiff: null,
      relDiffPct: null,
      stationHigher: false,
      stationName: station.stationName,
      distanceKm: station.distanceKm,
      measuredAt: station.measuredAt,
      reason: 'Station reading has missing or incompatible units (requires µg/m³).',
    };
  }

  if (station.distanceKm > MAX_STATION_DISTANCE_KM) {
    return {
      status: 'model-only',
      modelPm2_5: validModel,
      stationPm2_5: null,
      absDiff: null,
      relDiffPct: null,
      stationHigher: false,
      stationName: station.stationName,
      distanceKm: station.distanceKm,
      measuredAt: station.measuredAt,
      reason: `Nearest station is ${station.distanceKm} km away (beyond ${MAX_STATION_DISTANCE_KM} km limit).`,
    };
  }

  const measuredMs = Date.parse(station.measuredAt);
  const ageHours = Number.isFinite(measuredMs) ? (nowMs - measuredMs) / 3_600_000 : Infinity;
  if (ageHours > MAX_STATION_AGE_HOURS || ageHours < -1) {
    return {
      status: 'model-only',
      modelPm2_5: validModel,
      stationPm2_5: null,
      absDiff: null,
      relDiffPct: null,
      stationHigher: false,
      stationName: station.stationName,
      distanceKm: station.distanceKm,
      measuredAt: station.measuredAt,
      reason: `Station reading is older than ${MAX_STATION_AGE_HOURS} hours.`,
    };
  }

  const stationVal = Math.round(station.pm2_5 * 10) / 10;
  if (validModel === null) {
    return {
      status: 'model-only',
      modelPm2_5: null,
      stationPm2_5: stationVal,
      absDiff: null,
      relDiffPct: null,
      stationHigher: false,
      stationName: station.stationName,
      distanceKm: station.distanceKm,
      measuredAt: station.measuredAt,
      reason: 'Modelled PM2.5 is unavailable for comparison.',
    };
  }

  const absDiff = Math.round(Math.abs(stationVal - validModel) * 10) / 10;
  const baseline = Math.max(validModel, stationVal, 1);
  const relDiffPct = Math.round((absDiff / baseline) * 100);
  const stationHigher = stationVal > validModel;
  const differs = absDiff > AGREE_ABS_DIFF_UGM3 && relDiffPct > AGREE_REL_DIFF_PCT;

  return {
    status: differs ? 'differ' : 'agree',
    modelPm2_5: validModel,
    stationPm2_5: stationVal,
    absDiff,
    relDiffPct,
    stationHigher,
    stationName: station.stationName,
    distanceKm: station.distanceKm,
    measuredAt: station.measuredAt,
    reason: differs
      ? stationHigher
        ? `Station reads ${absDiff} µg/m³ (${relDiffPct}%) higher than the forecast model.`
        : `Station reads ${absDiff} µg/m³ (${relDiffPct}%) lower than the forecast model.`
      : `Station and forecast model agree within ${AGREE_ABS_DIFF_UGM3} µg/m³ or ${AGREE_REL_DIFF_PCT}%.`,
  };
}
