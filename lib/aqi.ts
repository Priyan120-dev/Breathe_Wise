import type { AqiCategoryMeta, SuitabilityLevel, UsAqiCategoryKey } from '@/types';

/**
 * Single source of truth for US AQI categories, REI weights, and visual encodings.
 * Weights: Good=1, Moderate=2, Unhealthy-for-sensitive=3, Unhealthy=4, Very unhealthy=5, Hazardous=6.
 */
export const US_AQI_CATEGORIES: readonly AqiCategoryMeta[] = [
  {
    key: 'good',
    label: 'Good',
    shortLabel: 'Good',
    usMin: 0,
    usMax: 50,
    weight: 1,
    suitabilityDefault: 'good',
    description: 'Air quality is satisfactory and poses little or no risk.',
  },
  {
    key: 'moderate',
    label: 'Moderate',
    shortLabel: 'Moderate',
    usMin: 51,
    usMax: 100,
    weight: 2,
    suitabilityDefault: 'caution',
    description: 'Acceptable air quality; unusually sensitive individuals may notice mild symptoms.',
  },
  {
    key: 'sensitive',
    label: 'Unhealthy for Sensitive Groups',
    shortLabel: 'Sensitive',
    usMin: 101,
    usMax: 150,
    weight: 3,
    suitabilityDefault: 'caution',
    description: 'Children, older adults, pregnant people, and those with heart or lung conditions may be affected.',
  },
  {
    key: 'unhealthy',
    label: 'Unhealthy',
    shortLabel: 'Unhealthy',
    usMin: 151,
    usMax: 200,
    weight: 4,
    suitabilityDefault: 'avoid',
    description: 'Everyone may begin to experience health effects; sensitive groups face more serious risks.',
  },
  {
    key: 'very_unhealthy',
    label: 'Very Unhealthy',
    shortLabel: 'Very Unhealthy',
    usMin: 201,
    usMax: 300,
    weight: 5,
    suitabilityDefault: 'avoid',
    description: 'Health alert: everyone is more likely to be affected by prolonged outdoor exertion.',
  },
  {
    key: 'hazardous',
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    usMin: 301,
    usMax: 9999,
    weight: 6,
    suitabilityDefault: 'avoid',
    description: 'Emergency conditions: avoid outdoor physical activity and keep indoor air as clean as possible.',
  },
] as const;

export function getUsAqiCategory(aqi: number | null | undefined): AqiCategoryMeta {
  const safeAqi = typeof aqi === 'number' && Number.isFinite(aqi) ? Math.max(0, Math.round(aqi)) : 50;
  for (const cat of US_AQI_CATEGORIES) {
    if (safeAqi >= cat.usMin && safeAqi <= cat.usMax) {
      return cat;
    }
  }
  return US_AQI_CATEGORIES[US_AQI_CATEGORIES.length - 1]!;
}

export function getCategoryByKey(key: UsAqiCategoryKey): AqiCategoryMeta {
  return US_AQI_CATEGORIES.find((c) => c.key === key) ?? US_AQI_CATEGORIES[0]!;
}

/**
 * Converts a PM2.5 concentration (µg/m³) to an approximate US AQI value
 * using US EPA 24-hour breakpoints so station PM2.5 can be evaluated
 * against the single-source-of-truth AQI thresholds without duplicating them.
 */
export function pm25ToApproxUsAqi(pm25: number): number {
  const c = Math.max(0, Math.floor(pm25 * 10) / 10);
  const breakpoints: Array<[number, number, number, number]> = [
    [0, 9.0, 0, 50],
    [9.1, 35.4, 51, 100],
    [35.5, 55.4, 101, 150],
    [55.5, 125.4, 151, 200],
    [125.5, 225.4, 201, 300],
    [225.5, 500.4, 301, 500],
  ];
  for (const [cLow, cHigh, iLow, iHigh] of breakpoints) {
    if (c <= cHigh) {
      return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (c - cLow) + iLow);
    }
  }
  return 500;
}

export function getEuropeanAqiLabel(eaqi: number | null | undefined): string {
  if (typeof eaqi !== 'number' || !Number.isFinite(eaqi)) return 'Unknown';
  if (eaqi <= 20) return 'Good';
  if (eaqi <= 40) return 'Fair';
  if (eaqi <= 60) return 'Moderate';
  if (eaqi <= 80) return 'Poor';
  if (eaqi <= 100) return 'Very Poor';
  return 'Extremely Poor';
}

export function getSuitabilityLabel(level: SuitabilityLevel): string {
  switch (level) {
    case 'good':
      return 'Good';
    case 'caution':
      return 'Caution';
    case 'avoid':
      return 'Avoid';
  }
}

export interface SuitabilityStyle {
  label: string;
  bgHex: string;
  borderHex: string;
  textHex: string;
  symbol: string;
}

export function getSuitabilityStyle(level: SuitabilityLevel): SuitabilityStyle {
  switch (level) {
    case 'good':
      return {
        label: 'Good',
        bgHex: '#ecfdf5',
        borderHex: '#047857',
        textHex: '#065f46',
        symbol: '✓',
      };
    case 'caution':
      return {
        label: 'Caution',
        bgHex: '#fffbeb',
        borderHex: '#b45309',
        textHex: '#92400e',
        symbol: '▲',
      };
    case 'avoid':
      return {
        label: 'Avoid',
        bgHex: '#fff1f2',
        borderHex: '#be123c',
        textHex: '#9f1239',
        symbol: '■',
      };
  }
}

export const POLLUTANT_INFO: Record<
  'pm2_5' | 'pm10' | 'nitrogen_dioxide' | 'ozone' | 'sulphur_dioxide' | 'carbon_monoxide',
  { name: string; unit: string; plainMeaning: string }
> = {
  pm2_5: {
    name: 'PM2.5',
    unit: 'µg/m³',
    plainMeaning: 'Fine particles from vehicle exhaust, wood/coal smoke, and winter smog that reach deep into lungs.',
  },
  pm10: {
    name: 'PM10',
    unit: 'µg/m³',
    plainMeaning: 'Coarser dust, road grit, and pollen particles that irritate airways and eyes.',
  },
  nitrogen_dioxide: {
    name: 'NO₂',
    unit: 'µg/m³',
    plainMeaning: 'Traffic and combustion gas that increases airway inflammation, especially near busy roads.',
  },
  ozone: {
    name: 'O₃',
    unit: 'µg/m³',
    plainMeaning: 'Ground-level ozone that irritates lung tissue and triggers coughing or asthma.',
  },
  sulphur_dioxide: {
    name: 'SO₂',
    unit: 'µg/m³',
    plainMeaning: 'Sulfur gas from fossil fuel burning and heating that can tighten airways.',
  },
  carbon_monoxide: {
    name: 'CO',
    unit: 'µg/m³',
    plainMeaning: 'Colorless gas from incomplete combustion and idling vehicles.',
  },
};
