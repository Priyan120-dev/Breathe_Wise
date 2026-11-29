import { getUsAqiCategory, pm25ToApproxUsAqi } from '@/lib/aqi';
import { compareRei, type ExposureSegment } from '@/lib/rei';
import type {
  CommuteOption,
  HourlyPoint,
  HouseholdProfile,
  PlanSlot,
  PollutantReading,
  ReiComparison,
  RulesEngineOutput,
  SourceComparison,
  SuitabilityLevel,
  VentilationAdvice,
  WindowSummary,
} from '@/types';

export const DEFAULT_PROFILE: HouseholdProfile = {
  sensitivities: [],
  commuteMode: 'transit',
  commuteHour: 8,
  schoolRunHour: null,
  homeType: 'apartment',
  budget: 'free',
  hasPurifier: false,
  hasMask: false,
};

/**
 * Computes outdoor suitability from US AQI and household sensitivity.
 * Sensitive households (children, older adults, respiratory, pregnancy)
 * receive stricter thresholds: Caution starts at 51, Avoid starts at 101.
 * Standard households: Good <= 50, Caution 51..150, Avoid >= 151.
 */
export function classifySuitability(
  usAqi: number | null | undefined,
  profile: HouseholdProfile,
): SuitabilityLevel {
  const aqi = typeof usAqi === 'number' && Number.isFinite(usAqi) ? usAqi : 50;
  const isSensitive = profile.sensitivities.length > 0;

  if (isSensitive) {
    if (aqi <= 50) return 'good';
    if (aqi <= 100) return 'caution';
    return 'avoid';
  }

  if (aqi <= 50) return 'good';
  if (aqi <= 150) return 'caution';
  return 'avoid';
}

export function getDominantPollutant(pollutants: PollutantReading): string {
  const candidates: Array<{ key: string; value: number | null; ref: number }> = [
    { key: 'PM2.5', value: pollutants.pm2_5, ref: 15 },
    { key: 'PM10', value: pollutants.pm10, ref: 45 },
    { key: 'NO₂', value: pollutants.nitrogen_dioxide, ref: 25 },
    { key: 'O₃', value: pollutants.ozone, ref: 100 },
    { key: 'SO₂', value: pollutants.sulphur_dioxide, ref: 40 },
    { key: 'CO', value: pollutants.carbon_monoxide, ref: 4000 },
  ];

  let best = 'PM2.5';
  let maxRatio = -1;
  for (const item of candidates) {
    if (typeof item.value === 'number' && item.value > 0) {
      const ratio = item.value / item.ref;
      if (ratio > maxRatio) {
        maxRatio = ratio;
        best = item.key;
      }
    }
  }
  return best;
}

/**
 * Finds the best (lowest average AQI) and worst (highest average AQI)
 * 2-hour contiguous windows in the next 24 hours.
 */
export function findOutdoorWindows(
  hourly: readonly HourlyPoint[],
  profile: HouseholdProfile,
): { best: WindowSummary | null; worst: WindowSummary | null } {
  const next24 = hourly.slice(0, 24).filter((h) => typeof h.usAqi === 'number');
  if (next24.length < 2) {
    return { best: null, worst: null };
  }

  let bestAvg = Infinity;
  let bestPair: [HourlyPoint, HourlyPoint] | null = null;
  let worstAvg = -Infinity;
  let worstPair: [HourlyPoint, HourlyPoint] | null = null;

  for (let i = 0; i < next24.length - 1; i++) {
    const a = next24[i]!;
    const b = next24[i + 1]!;
    const avg = ((a.usAqi ?? 50) + (b.usAqi ?? 50)) / 2;

    if (avg < bestAvg) {
      bestAvg = avg;
      bestPair = [a, b];
    }
    if (avg > worstAvg) {
      worstAvg = avg;
      worstPair = [a, b];
    }
  }

  const best: WindowSummary | null = bestPair
    ? {
        startHour: bestPair[0].hourLabel,
        endHour: bestPair[1].hourLabel,
        avgUsAqi: Math.round(bestAvg),
        suitability: classifySuitability(bestAvg, profile),
        reason: `Lowest modeled 2-hour average AQI (${Math.round(bestAvg)}) in the next 24h.`,
      }
    : null;

  const worst: WindowSummary | null = worstPair
    ? {
        startHour: worstPair[0].hourLabel,
        endHour: worstPair[1].hourLabel,
        avgUsAqi: Math.round(worstAvg),
        suitability: classifySuitability(worstAvg, profile),
        reason: `Highest modeled 2-hour average AQI (${Math.round(worstAvg)}) in the next 24h.`,
      }
    : null;

  return { best, worst };
}

export function buildVentilationAdvice(
  currentUsAqi: number,
  bestWindow: WindowSummary | null,
  profile: HouseholdProfile,
): VentilationAdvice {
  const currentSuit = classifySuitability(currentUsAqi, profile);

  if (currentSuit === 'good') {
    return {
      status: 'open',
      headline: 'Safe to open windows for cross-ventilation',
      detail:
        'Outdoor air is currently in the Good range. Air out living spaces and bedrooms for 15–30 minutes.',
      bestWindow: bestWindow ? `${bestWindow.startHour}–${bestWindow.endHour}` : null,
    };
  }

  if (currentSuit === 'caution') {
    return {
      status: 'brief',
      headline: 'Brief ventilation only; prefer the cleanest window',
      detail: bestWindow
        ? `Keep windows mostly closed now. Plan a short 10-minute air exchange around ${bestWindow.startHour}–${bestWindow.endHour} (avg AQI ${bestWindow.avgUsAqi}).`
        : 'Keep windows mostly closed and ventilate briefly only when cooking.',
      bestWindow: bestWindow ? `${bestWindow.startHour}–${bestWindow.endHour}` : null,
    };
  }

  return {
    status: 'keep_closed',
    headline: 'Keep windows closed and seal drafts',
    detail: bestWindow
      ? `Outdoor air is unhealthy. Keep windows shut; if indoor air feels stuffy, wait for the lowest window (${bestWindow.startHour}–${bestWindow.endHour}, avg AQI ${bestWindow.avgUsAqi}) for a quick 5-minute flush.`
      : 'Keep windows closed, run indoor filtration if available, and use kitchen exhaust when cooking.',
    bestWindow: bestWindow ? `${bestWindow.startHour}–${bestWindow.endHour}` : null,
  };
}

export function rankCommuteOptions(
  currentUsAqi: number,
  profile: HouseholdProfile,
): CommuteOption[] {
  const suit = classifySuitability(currentUsAqi, profile);
  const options: CommuteOption[] = [
    {
      id: 'wfh',
      mode: 'wfh',
      title: 'Work or study from home (if feasible)',
      suitability: 'good',
      rank: suit === 'avoid' ? 1 : 3,
      exposureTradeoff: 'Eliminates commute outdoor exposure (0 min outdoors).',
      environmentalBenefit: 'Removes a full round-trip of vehicle emissions during stagnant air.',
      accessibilityNote: 'Requires remote-capable role or school flexibility.',
      estimatedOutdoorMinutes: 0,
    },
    {
      id: 'transit',
      mode: 'transit',
      title: 'Public transit (bus / metro / rail)',
      suitability: suit === 'avoid' ? 'caution' : 'good',
      rank: suit === 'avoid' ? 2 : 1,
      exposureTradeoff:
        suit === 'avoid'
          ? 'Short walk/wait at stops (~15 min outdoors); wear a well-fitting N95/FFP2 mask.'
          : 'Low-to-moderate brief exposure during station walks.',
      environmentalBenefit: 'Replaces solo car trips, cutting per-person tailpipe PM2.5 and NO₂.',
      accessibilityNote: 'Step-free access varies by station; check route accessibility.',
      estimatedOutdoorMinutes: 15,
    },
    {
      id: 'carpool',
      mode: 'carpool',
      title: 'Carpool / shared ride with recirculate mode',
      suitability: suit === 'avoid' ? 'caution' : 'good',
      rank: suit === 'avoid' ? 3 : 2,
      exposureTradeoff:
        'Minimal outdoor time (~5 min). Set cabin AC/heat to recirculate to reduce PM2.5 entry.',
      environmentalBenefit: 'Consolidates multiple solo commutes into one vehicle.',
      accessibilityNote:
        'Door-to-door option suitable for children, older adults, and mobility needs.',
      estimatedOutdoorMinutes: 5,
    },
    {
      id: 'combine_trips',
      mode: 'combine_trips',
      title: 'Combine errands into one midday trip & avoid idling',
      suitability: suit === 'avoid' ? 'caution' : 'good',
      rank: 4,
      exposureTradeoff: 'Shifts errands out of morning/evening inversion peaks.',
      environmentalBenefit:
        'Fewer cold-starts and zero idling reduce concentrated neighborhood exhaust.',
      accessibilityNote: 'Works with any transport mode.',
      estimatedOutdoorMinutes: 20,
    },
    {
      id: 'walk',
      mode: 'walk',
      title: 'Walking via side streets (away from main roads)',
      suitability: suit === 'good' ? 'good' : suit === 'caution' ? 'caution' : 'avoid',
      rank: suit === 'good' ? 2 : 5,
      exposureTradeoff:
        suit === 'avoid'
          ? 'Sustained breathing of polluted air (~30 min); avoid or wear a sealed N95/FFP2.'
          : 'Side-street routes reduce direct NO₂ spikes compared to arterial roads.',
      environmentalBenefit: 'Zero tailpipe emissions.',
      accessibilityNote: 'Moderate physical effort; allow extra time on uneven winter pavements.',
      estimatedOutdoorMinutes: 30,
    },
    {
      id: 'cycle',
      mode: 'cycle',
      title: 'Cycling on low-traffic routes',
      suitability: suit === 'good' ? 'good' : 'avoid',
      rank: suit === 'good' ? 3 : 6,
      exposureTradeoff:
        suit === 'good'
          ? 'Safe today; choose parks or residential streets.'
          : 'Higher breathing rate increases particle intake during elevated AQI—defer until air clears.',
      environmentalBenefit: 'Zero tailpipe emissions and zero road-dust resuspension.',
      accessibilityNote: 'Not recommended during icy winter conditions or AQI > 100.',
      estimatedOutdoorMinutes: 30,
    },
  ];

  return options.sort((a, b) => a.rank - b.rank);
}

export function buildInversionNote(windKmh: number | null, tempC: number | null): string | null {
  if (typeof windKmh === 'number' && windKmh < 8) {
    return 'Calm winds (< 8 km/h) can slow pollutant dispersion. In winter, cold air trapped near the ground (temperature inversion) often holds smoke and traffic exhaust close to street level.';
  }
  if (typeof tempC === 'number' && tempC <= 5) {
    return 'Cold winter weather often increases residential heating emissions and morning inversions, which can concentrate fine particles near the ground.';
  }
  return null;
}

export function runRulesEngine(
  currentUsAqi: number,
  pollutants: PollutantReading,
  hourly: readonly HourlyPoint[],
  windKmh: number | null,
  tempC: number | null,
  profile: HouseholdProfile,
  comparison?: SourceComparison,
): RulesEngineOutput {
  const useStationCaution =
    comparison?.status === 'differ' && comparison.stationHigher && comparison.stationPm2_5 !== null;

  const effectiveCurrentAqi = useStationCaution
    ? Math.max(currentUsAqi, pm25ToApproxUsAqi(comparison.stationPm2_5!))
    : currentUsAqi;

  const nowSuitability = classifySuitability(effectiveCurrentAqi, profile);
  const category = getUsAqiCategory(effectiveCurrentAqi);
  const sensitivityAdjusted = profile.sensitivities.length > 0;

  let nowHeadline = `${category.label} air quality (US AQI ${Math.round(effectiveCurrentAqi)}).`;
  if (nowSuitability === 'good') {
    nowHeadline = 'Air quality is good for normal outdoor routines and window ventilation.';
  } else if (nowSuitability === 'caution') {
    nowHeadline = sensitivityAdjusted
      ? 'Elevated pollution for sensitive household members—shorten outdoor exertion and time trips carefully.'
      : 'Moderate pollution—keep outdoor exertion lighter and watch for afternoon/evening changes.';
  } else {
    nowHeadline =
      'High pollution levels—move exercise indoors, keep windows shut, and wear a well-fitting N95/FFP2 if going out.';
  }

  const { best, worst } = findOutdoorWindows(hourly, profile);
  const ventilation = buildVentilationAdvice(effectiveCurrentAqi, best, profile);
  const rankedCommuteOptions = rankCommuteOptions(effectiveCurrentAqi, profile);
  const dominantPollutant = getDominantPollutant(pollutants);
  const inversionNote = buildInversionNote(windKmh, tempC);

  return {
    nowSuitability,
    nowHeadline,
    cautionNote: useStationCaution
      ? 'A nearby station reads higher than the forecast model, so this advice is more cautious.'
      : undefined,
    dominantPollutant,
    bestOutdoorWindow: best,
    worstOutdoorWindow: worst,
    ventilation,
    rankedCommuteOptions,
    inversionNote,
    sensitivityAdjusted,
  };
}

/**
 * Generates deterministic rule-based daily plan slots + REI comparison.
 * Used both as the structured input to Gemini and as the complete fallback when AI is unavailable.
 */
export function buildDeterministicPlan(
  hourly: readonly HourlyPoint[],
  profile: HouseholdProfile,
  currentUsAqi: number,
): { summary: string; slots: PlanSlot[]; reiComparison: ReiComparison } {
  const { best, worst } = findOutdoorWindows(hourly, profile);
  const findHourAqi = (targetHour: number): number => {
    const match = hourly.find((h) => Number(h.hourLabel.slice(0, 2)) === targetHour);
    return match?.usAqi ?? currentUsAqi;
  };

  const commuteAqi = findHourAqi(profile.commuteHour);
  const middayAqi = best?.avgUsAqi ?? findHourAqi(13);
  const eveningAqi = worst?.avgUsAqi ?? findHourAqi(19);

  const commuteSuit = classifySuitability(commuteAqi, profile);
  const middaySuit = classifySuitability(middayAqi, profile);
  const eveningSuit = classifySuitability(eveningAqi, profile);

  const slots: PlanSlot[] = [
    {
      timeRange: `${String(profile.commuteHour).padStart(2, '0')}:00–${String((profile.commuteHour + 1) % 24).padStart(2, '0')}:00`,
      activity: profile.schoolRunHour !== null ? 'Morning Commute & School Run' : 'Morning Commute',
      suitability: commuteSuit,
      guidance:
        commuteSuit === 'avoid'
          ? `Modeled AQI is ${Math.round(commuteAqi)}. Prefer transit or carpool with recirculate mode; wear an N95/FFP2 mask for walks to stops.`
          : commuteSuit === 'caution'
            ? `Modeled AQI is ${Math.round(commuteAqi)}. Use side streets away from busy traffic and keep brisk walking moderate.`
            : `Modeled AQI is ${Math.round(commuteAqi)}. Good conditions for walking, cycling, or transit.`,
      indoorAlternative:
        commuteSuit === 'avoid'
          ? 'If remote work is possible today, shifting to WFH avoids morning peak exposure.'
          : undefined,
    },
    {
      timeRange: best ? `${best.startHour}–${best.endHour}` : '12:00–14:00',
      activity: 'Best Window: Errands & Brief Ventilation',
      suitability: middaySuit,
      guidance:
        middaySuit === 'avoid'
          ? `Lowest modeled window (${Math.round(middayAqi)} AQI), but still elevated. Keep errands consolidated and brief; ventilate only 5 minutes if needed.`
          : `Cleanest 2-hour window today (avg AQI ${Math.round(middayAqi)}). Good time for outdoor errands and a 10–15 minute cross-ventilation flush.`,
    },
    {
      timeRange: '16:00–18:00',
      activity: 'Afternoon Exercise & Cooking Prep',
      suitability: classifySuitability(findHourAqi(17), profile),
      guidance:
        'Use your range hood and pot lids when cooking dinner. Move vigorous cardio indoors if outdoor AQI exceeds your household threshold.',
      indoorAlternative: 'Indoor stretching, bodyweight circuit, or brisk stair/hallway walk.',
    },
    {
      timeRange: worst ? `${worst.startHour}–${worst.endHour}` : '19:00–21:00',
      activity: 'Evening Wind-Down (Peak Smog Risk)',
      suitability: eveningSuit,
      guidance:
        eveningSuit === 'good'
          ? `Air remains favorable (avg AQI ${Math.round(eveningAqi)}). Light evening walk is fine.`
          : `Peak modeled pollution window (avg AQI ${Math.round(eveningAqi)}). Keep windows latched, run HEPA/box-fan filtration if available, and avoid candles or incense.`,
      indoorAlternative: 'Indoor family time, reading, or light mobility routine.',
    },
  ];

  // REI comparison: usual day (90 min outdoors across morning/afternoon/evening)
  // vs suggested day (shorter outdoor time shifted to best window, or 0 if WFH/avoid)
  const usualSegments: ExposureSegment[] = [
    { minutesOutdoors: 30, usAqi: commuteAqi },
    { minutesOutdoors: 30, usAqi: findHourAqi(16) },
    { minutesOutdoors: 30, usAqi: eveningAqi },
  ];

  const suggestedSegments: ExposureSegment[] = [
    { minutesOutdoors: commuteSuit === 'avoid' ? 10 : 20, usAqi: commuteAqi },
    { minutesOutdoors: middaySuit === 'avoid' ? 10 : 25, usAqi: middayAqi },
    { minutesOutdoors: eveningSuit === 'good' ? 20 : 0, usAqi: eveningAqi },
  ];

  const reiComparison = compareRei(usualSegments, suggestedSegments);

  const summary = best
    ? `Rule-based plan: aim outdoor errands for ${best.startHour}–${best.endHour} (avg AQI ${best.avgUsAqi}) and stay indoors with windows closed around ${worst?.startHour ?? '19:00'}–${worst?.endHour ?? '21:00'}.`
    : `Rule-based plan tailored to current US AQI ${Math.round(currentUsAqi)}.`;

  return { summary, slots, reiComparison };
}
