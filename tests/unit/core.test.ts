import { describe, expect, it } from 'vitest';
import { getEuropeanAqiLabel, getSuitabilityLabel, getUsAqiCategory } from '@/lib/aqi';
import { calculateRei, compareRei } from '@/lib/rei';
import {
  buildVentilationAdvice,
  classifySuitability,
  DEFAULT_PROFILE,
  findOutdoorWindows,
  rankCommuteOptions,
} from '@/lib/rules-engine';
import { AqiQuerySchema, HouseholdProfileSchema, PlanRequestSchema } from '@/lib/validation';
import type { HourlyPoint } from '@/types';

function makeHourly(values: number[]): HourlyPoint[] {
  return values.map((v, i) => ({
    time: `2026-11-29T${String(i % 24).padStart(2, '0')}:00:00Z`,
    hourLabel: `${String(i % 24).padStart(2, '0')}:00`,
    usAqi: v,
    europeanAqi: Math.round(v * 0.5),
    pm2_5: v * 0.5,
    pm10: v * 0.8,
    nitrogen_dioxide: 25,
    ozone: 30,
    temperatureC: 10,
    humidityPct: 60,
    windKmh: 5,
    precipitationMm: 0,
    suitability: 'caution',
    categoryKey: 'moderate',
  }));
}

describe('US AQI category mapping and boundaries', () => {
  it('maps exact category boundaries accurately', () => {
    expect(getUsAqiCategory(0).key).toBe('good');
    expect(getUsAqiCategory(50).key).toBe('good');
    expect(getUsAqiCategory(51).key).toBe('moderate');
    expect(getUsAqiCategory(100).key).toBe('moderate');
    expect(getUsAqiCategory(101).key).toBe('sensitive');
    expect(getUsAqiCategory(150).key).toBe('sensitive');
    expect(getUsAqiCategory(151).key).toBe('unhealthy');
    expect(getUsAqiCategory(200).key).toBe('unhealthy');
    expect(getUsAqiCategory(201).key).toBe('very_unhealthy');
    expect(getUsAqiCategory(300).key).toBe('very_unhealthy');
    expect(getUsAqiCategory(301).key).toBe('hazardous');
  });

  it('maps European AQI labels and suitability labels', () => {
    expect(getEuropeanAqiLabel(15)).toBe('Good');
    expect(getEuropeanAqiLabel(55)).toBe('Moderate');
    expect(getSuitabilityLabel('avoid')).toBe('Avoid');
  });
});

describe('Rules engine', () => {
  it('applies stricter suitability thresholds for sensitive households', () => {
    const sensitiveProfile = { ...DEFAULT_PROFILE, sensitivities: ['child' as const] };
    expect(classifySuitability(120, DEFAULT_PROFILE)).toBe('caution');
    expect(classifySuitability(120, sensitiveProfile)).toBe('avoid');
    expect(classifySuitability(45, sensitiveProfile)).toBe('good');
  });

  it('identifies best and worst 2-hour windows', () => {
    const hourly = makeHourly([180, 190, 160, 80, 70, 120, 210, 220]);
    const { best, worst } = findOutdoorWindows(hourly, DEFAULT_PROFILE);
    expect(best?.startHour).toBe('03:00');
    expect(best?.avgUsAqi).toBe(75);
    expect(worst?.startHour).toBe('06:00');
    expect(worst?.avgUsAqi).toBe(215);
  });

  it('builds appropriate ventilation advice for good vs avoid conditions', () => {
    expect(buildVentilationAdvice(35, null, DEFAULT_PROFILE).status).toBe('open');
    expect(buildVentilationAdvice(85, null, DEFAULT_PROFILE).status).toBe('brief');
    expect(buildVentilationAdvice(185, null, DEFAULT_PROFILE).status).toBe('keep_closed');
  });

  it('ranks WFH and transit ahead of cycling during severe smog', () => {
    const ranked = rankCommuteOptions(190, DEFAULT_PROFILE);
    expect(ranked[0]?.mode).toBe('wfh');
    expect(ranked[ranked.length - 1]?.mode).toBe('cycle');
  });
});

describe('Relative Exposure Index (REI)', () => {
  it('computes sum of (minutes/60 * weight) accurately', () => {
    // 60 min at AQI 40 (weight 1) + 30 min at AQI 160 (weight 4) = 1 + 2 = 3
    const rei = calculateRei([
      { minutesOutdoors: 60, usAqi: 40 },
      { minutesOutdoors: 30, usAqi: 160 },
    ]);
    expect(rei).toBe(3);
  });

  it('compares usual vs suggested REI', () => {
    const cmp = compareRei(
      [{ minutesOutdoors: 60, usAqi: 180 }], // weight 4 -> 4
      [{ minutesOutdoors: 30, usAqi: 80 }], // weight 2 -> 1
    );
    expect(cmp.usualRei).toBe(4);
    expect(cmp.suggestedRei).toBe(1);
    expect(cmp.difference).toBe(3);
    expect(cmp.percentChange).toBe(-75);
  });
});

describe('Validation schemas', () => {
  it('rejects out-of-range coordinates and unknown fields', () => {
    expect(AqiQuerySchema.safeParse({ lat: 95, lon: 10 }).success).toBe(false);
    expect(AqiQuerySchema.safeParse({ lat: 31.5, lon: 74.3, extra: 'bad' }).success).toBe(false);
    expect(
      HouseholdProfileSchema.safeParse({ ...DEFAULT_PROFILE, unknownProp: true }).success,
    ).toBe(false);
    expect(PlanRequestSchema.safeParse({}).success).toBe(false);
  });
});
