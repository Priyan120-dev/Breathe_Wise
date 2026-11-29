import { getUsAqiCategory } from '@/lib/aqi';
import type { ReiComparison } from '@/types';

export interface ExposureSegment {
  minutesOutdoors: number;
  usAqi: number;
}

export const REI_DISCLAIMER =
  'Relative Exposure Index (REI) is a comparative planning estimate—not a medical or personal dose measurement. Formula: sum over hours of (minutes outdoors / 60 × US AQI category weight, 1–6).';

/**
 * Computes the Relative Exposure Index (REI) for a set of outdoor exposure segments.
 * REI = sum over segments of (minutesOutdoors / 60 * categoryWeight)
 * Weights: Good=1, Moderate=2, Sensitive=3, Unhealthy=4, Very Unhealthy=5, Hazardous=6.
 */
export function calculateRei(segments: readonly ExposureSegment[]): number {
  let total = 0;
  for (const seg of segments) {
    const mins = Math.max(0, Math.min(1440, seg.minutesOutdoors));
    if (mins === 0) continue;
    const weight = getUsAqiCategory(seg.usAqi).weight;
    total += (mins / 60) * weight;
  }
  return Math.round(total * 100) / 100;
}

export function compareRei(
  usualSegments: readonly ExposureSegment[],
  suggestedSegments: readonly ExposureSegment[],
): ReiComparison {
  const usualRei = calculateRei(usualSegments);
  const suggestedRei = calculateRei(suggestedSegments);
  const difference = Math.round((usualRei - suggestedRei) * 100) / 100;
  const percentChange = usualRei > 0 ? Math.round(((suggestedRei - usualRei) / usualRei) * 100) : 0;

  const usualMinutesOutdoors = usualSegments.reduce(
    (acc, s) => acc + Math.max(0, s.minutesOutdoors),
    0,
  );
  const suggestedMinutesOutdoors = suggestedSegments.reduce(
    (acc, s) => acc + Math.max(0, s.minutesOutdoors),
    0,
  );

  return {
    usualRei,
    suggestedRei,
    difference,
    percentChange,
    usualMinutesOutdoors,
    suggestedMinutesOutdoors,
    disclaimer: REI_DISCLAIMER,
  };
}
