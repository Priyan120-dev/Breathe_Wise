import { z } from 'zod';

export const SensitivityGroupSchema = z.enum([
  'child',
  'older_adult',
  'respiratory',
  'pregnancy',
]);

export const CommuteModeSchema = z.enum([
  'drive_solo',
  'transit',
  'walk',
  'cycle',
  'carpool',
  'wfh',
]);

export const HomeTypeSchema = z.enum(['apartment', 'house']);
export const BudgetLevelSchema = z.enum(['free', 'low', 'medium']);

export const HouseholdProfileSchema = z
  .object({
    sensitivities: z.array(SensitivityGroupSchema).max(4),
    commuteMode: CommuteModeSchema,
    commuteHour: z.number().int().min(0).max(23),
    schoolRunHour: z.number().int().min(0).max(23).nullable(),
    homeType: HomeTypeSchema,
    budget: BudgetLevelSchema,
    hasPurifier: z.boolean(),
    hasMask: z.boolean(),
  })
  .strict();

export const LocationPointSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    country: z.string().trim().max(80).optional(),
    admin1: z.string().trim().max(80).optional(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    timezone: z.string().trim().max(64).optional(),
  })
  .strict();

export const GeocodeQuerySchema = z
  .object({
    q: z.string().trim().min(2).max(80),
  })
  .strict();

export const AqiQuerySchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90),
    lon: z.coerce.number().min(-180).max(180),
    name: z.string().trim().min(1).max(120).optional(),
    country: z.string().trim().max(80).optional(),
  })
  .strict();

export const SuitabilitySchema = z.enum(['good', 'caution', 'avoid']);

export const SourceComparisonSchema = z
  .object({
    status: z.enum(['agree', 'differ', 'model-only']),
    modelPm2_5: z.number().min(0).max(2000).nullable(),
    stationPm2_5: z.number().min(0).max(2000).nullable(),
    absDiff: z.number().min(0).max(2000).nullable(),
    relDiffPct: z.number().min(0).max(1000).nullable(),
    stationHigher: z.boolean(),
    stationName: z.string().max(160).nullable(),
    distanceKm: z.number().min(0).max(500).nullable(),
    measuredAt: z.string().max(64).nullable(),
    reason: z.string().max(240),
  })
  .strict();

export const PlanRequestSchema = z
  .object({
    location: LocationPointSchema,
    profile: HouseholdProfileSchema,
    preferences: z.array(z.string().trim().min(1).max(100)).max(6).default([]),
    currentUsAqi: z.number().min(0).max(1000),
    hourlySummary: z
      .array(
        z
          .object({
            hourLabel: z.string().max(16),
            usAqi: z.number().min(0).max(1000).nullable(),
            suitability: SuitabilitySchema,
            temperatureC: z.number().min(-60).max(60).nullable(),
            windKmh: z.number().min(0).max(300).nullable(),
          })
          .strict(),
      )
      .min(1)
      .max(48),
    bestWindow: z.string().max(120).nullable(),
    worstWindow: z.string().max(120).nullable(),
    ventilationHeadline: z.string().max(200),
    dataAsOf: z.string().max(64),
    isDemo: z.boolean(),
    stationComparison: SourceComparisonSchema.optional(),
  })
  .strict();

export const GeminiPlanOutputSchema = z
  .object({
    summary: z.string().min(10).max(600),
    slots: z
      .array(
        z
          .object({
            timeRange: z.string().min(3).max(40),
            activity: z.string().min(2).max(80),
            suitability: SuitabilitySchema,
            guidance: z.string().min(5).max(320),
            indoorAlternative: z.string().max(240).optional(),
          })
          .strict(),
      )
      .min(3)
      .max(8),
  })
  .strict();

export const ChatTurnSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(800),
    timestamp: z.string().max(64),
  })
  .strict();

export const ChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(500),
    history: z.array(ChatTurnSchema).max(8).default([]),
    context: z
      .object({
        locationName: z.string().max(120),
        usAqi: z.number().min(0).max(1000).nullable(),
        categoryLabel: z.string().max(60),
        dominantPollutant: z.string().max(30),
        suitability: SuitabilitySchema,
        ventilationAdvice: z.string().max(240),
        dataAsOf: z.string().max(64),
        isDemo: z.boolean(),
        liveAvailable: z.boolean(),
        sensitivities: z.array(SensitivityGroupSchema).max(4),
        bestWindow: z.string().max(120).nullable().optional(),
        worstWindow: z.string().max(120).nullable().optional(),
        commuteMode: CommuteModeSchema.optional(),
        budget: BudgetLevelSchema.optional(),
        hasPurifier: z.boolean().optional(),
        hasMask: z.boolean().optional(),
        stationComparison: SourceComparisonSchema.optional(),
      })
      .strict(),
  })
  .strict();

export const GeminiChatOutputSchema = z
  .object({
    reply: z.string().min(5).max(1200),
    actionBullets: z.array(z.string().min(3).max(200)).max(4),
    medicalNotice: z.string().max(300).optional(),
  })
  .strict();

// Upstream Open-Meteo response schemas
export const OpenMeteoGeocodeResponseSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country: z.string().optional(),
        admin1: z.string().optional(),
        timezone: z.string().optional(),
      }),
    )
    .optional(),
});

export const OpenMeteoAqResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().optional(),
  current: z
    .object({
      time: z.string(),
      us_aqi: z.number().nullable().optional(),
      european_aqi: z.number().nullable().optional(),
      pm2_5: z.number().nullable().optional(),
      pm10: z.number().nullable().optional(),
      nitrogen_dioxide: z.number().nullable().optional(),
      ozone: z.number().nullable().optional(),
      sulphur_dioxide: z.number().nullable().optional(),
      carbon_monoxide: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z.object({
    time: z.array(z.string()),
    us_aqi: z.array(z.number().nullable()).optional(),
    european_aqi: z.array(z.number().nullable()).optional(),
    pm2_5: z.array(z.number().nullable()).optional(),
    pm10: z.array(z.number().nullable()).optional(),
    nitrogen_dioxide: z.array(z.number().nullable()).optional(),
    ozone: z.array(z.number().nullable()).optional(),
  }),
});

export const OpenMeteoWeatherResponseSchema = z.object({
  current: z
    .object({
      time: z.string(),
      temperature_2m: z.number().nullable().optional(),
      relative_humidity_2m: z.number().nullable().optional(),
      wind_speed_10m: z.number().nullable().optional(),
      precipitation: z.number().nullable().optional(),
    })
    .optional(),
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number().nullable()).optional(),
    relative_humidity_2m: z.array(z.number().nullable()).optional(),
    wind_speed_10m: z.array(z.number().nullable()).optional(),
    precipitation: z.array(z.number().nullable()).optional(),
  }),
});
