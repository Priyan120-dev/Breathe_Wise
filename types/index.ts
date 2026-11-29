export type SensitivityGroup = 'child' | 'older_adult' | 'respiratory' | 'pregnancy';

export type CommuteMode = 'drive_solo' | 'transit' | 'walk' | 'cycle' | 'carpool' | 'wfh';

export type HomeType = 'apartment' | 'house';

export type BudgetLevel = 'free' | 'low' | 'medium';

export interface HouseholdProfile {
  sensitivities: SensitivityGroup[];
  commuteMode: CommuteMode;
  commuteHour: number; // 0-23
  schoolRunHour: number | null; // 0-23 or null if not applicable
  homeType: HomeType;
  budget: BudgetLevel;
  hasPurifier: boolean;
  hasMask: boolean;
}

export interface LocationPoint {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export type UsAqiCategoryKey =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous';

export type SuitabilityLevel = 'good' | 'caution' | 'avoid';

export interface AqiCategoryMeta {
  key: UsAqiCategoryKey;
  label: string;
  shortLabel: string;
  usMin: number;
  usMax: number;
  weight: number; // REI weight 1..6
  suitabilityDefault: SuitabilityLevel;
  description: string;
}

export interface PollutantReading {
  pm2_5: number | null;
  pm10: number | null;
  nitrogen_dioxide: number | null;
  ozone: number | null;
  sulphur_dioxide: number | null;
  carbon_monoxide: number | null;
}

export interface HourlyPoint {
  time: string; // ISO string
  hourLabel: string; // e.g., "08:00"
  usAqi: number | null;
  europeanAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
  nitrogen_dioxide: number | null;
  ozone: number | null;
  temperatureC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  precipitationMm: number | null;
  suitability: SuitabilityLevel;
  categoryKey: UsAqiCategoryKey;
}

export interface WindowSummary {
  startHour: string;
  endHour: string;
  avgUsAqi: number;
  suitability: SuitabilityLevel;
  reason: string;
}

export interface CommuteOption {
  id: string;
  mode: CommuteMode | 'combine_trips' | 'no_idling' | 'electric_shared';
  title: string;
  suitability: SuitabilityLevel;
  rank: number;
  exposureTradeoff: string;
  environmentalBenefit: string;
  accessibilityNote: string;
  estimatedOutdoorMinutes: number;
}

export interface VentilationAdvice {
  status: 'open' | 'brief' | 'keep_closed';
  headline: string;
  detail: string;
  bestWindow: string | null;
}

export type DataConfidenceStatus = 'agree' | 'differ' | 'model-only';

export interface StationReading {
  stationId: number;
  stationName: string;
  provider?: string;
  distanceKm: number;
  pm2_5: number;
  units: string;
  measuredAt: string;
}

export interface SourceComparison {
  status: DataConfidenceStatus;
  modelPm2_5: number | null;
  stationPm2_5: number | null;
  absDiff: number | null;
  relDiffPct: number | null;
  stationHigher: boolean;
  stationName: string | null;
  distanceKm: number | null;
  measuredAt: string | null;
  reason: string;
}

export interface RulesEngineOutput {
  nowSuitability: SuitabilityLevel;
  nowHeadline: string;
  cautionNote?: string;
  dominantPollutant: string;
  bestOutdoorWindow: WindowSummary | null;
  worstOutdoorWindow: WindowSummary | null;
  ventilation: VentilationAdvice;
  rankedCommuteOptions: CommuteOption[];
  inversionNote: string | null;
  sensitivityAdjusted: boolean;
}

export interface AqiPayload {
  location: LocationPoint;
  current: {
    usAqi: number;
    europeanAqi: number;
    categoryKey: UsAqiCategoryKey;
    categoryLabel: string;
    pollutants: PollutantReading;
    temperatureC: number | null;
    humidityPct: number | null;
    windKmh: number | null;
    precipitationMm: number | null;
  };
  hourly: HourlyPoint[];
  fetchedAt: string; // ISO
  dataAsOf: string; // ISO
  source: 'open-meteo-cams' | 'demo';
  isDemo: boolean;
  rules: RulesEngineOutput;
}

export interface PlanSlot {
  timeRange: string;
  activity: string;
  suitability: SuitabilityLevel;
  guidance: string;
  indoorAlternative?: string;
}

export interface ReiComparison {
  usualRei: number;
  suggestedRei: number;
  difference: number;
  percentChange: number;
  usualMinutesOutdoors: number;
  suggestedMinutesOutdoors: number;
  disclaimer: string;
}

export type FallbackReason =
  | 'missing_key'
  | 'http_error'
  | 'timeout'
  | 'schema_error'
  | 'rate_limit'
  | 'unknown';

export interface PlanResponse {
  isFallback: boolean;
  fallbackReason?: FallbackReason;
  fallbackMessage?: string;
  badgeLabel: string;
  summary: string;
  slots: PlanSlot[];
  reiComparison: ReiComparison;
  generatedAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatResponse {
  isFallback: boolean;
  fallbackReason?: FallbackReason;
  fallbackMessage?: string;
  badgeLabel: string;
  reply: string;
  actionBullets: string[];
  medicalNotice?: string;
}

export interface IndoorToolkitItem {
  id: string;
  title: string;
  category: 'ventilation' | 'cooking' | 'cleaning' | 'filtration' | 'habits';
  budget: BudgetLevel;
  concerns: Array<'pm25' | 'no2' | 'smog' | 'general'>;
  summary: string;
  steps: string[];
  cautionNote?: string;
}

export interface HabitDefinition {
  id: string;
  title: string;
  category: 'commute' | 'indoor' | 'protection';
  description: string;
  reiImpactNote: string;
}

export interface HabitLog {
  [dateIso: string]: string[]; // array of completed habit IDs
}
