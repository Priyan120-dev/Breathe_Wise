import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { ZodError, type z } from 'zod';
import {
  buildChatPrompt,
  buildPlanPrompt,
  CHAT_SYSTEM_INSTRUCTION,
  PLAN_SYSTEM_INSTRUCTION,
} from '@/lib/prompts';
import { buildDeterministicPlan, classifySuitability } from '@/lib/rules-engine';
import {
  GeminiChatOutputSchema,
  GeminiPlanOutputSchema,
  type ChatRequestSchema,
  type PlanRequestSchema,
} from '@/lib/validation';
import type { ChatResponse, FallbackReason, HourlyPoint, PlanResponse } from '@/types';

const GEMINI_TIMEOUT_MS = 12_000;
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    slots: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timeRange: { type: Type.STRING },
          activity: { type: Type.STRING },
          suitability: { type: Type.STRING },
          guidance: { type: Type.STRING },
          indoorAlternative: { type: Type.STRING },
        },
        required: ['timeRange', 'activity', 'suitability', 'guidance'],
      },
    },
  },
  required: ['summary', 'slots'],
};

const CHAT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    reply: { type: Type.STRING },
    actionBullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    medicalNotice: { type: Type.STRING },
  },
  required: ['reply', 'actionBullets'],
};

class MissingApiKeyError extends Error {
  constructor() {
    super('GEMINI_API_KEY not configured');
    this.name = 'MissingApiKeyError';
  }
}

class GeminiTimeoutError extends Error {
  constructor() {
    super('Gemini request timed out');
    this.name = 'GeminiTimeoutError';
  }
}

function getGeminiConfig(): { apiKey: string; model: string } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

function getGrokConfig(): { apiKey: string; baseUrl: string; model: string } | null {
  const apiKey = process.env.GROK_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (process.env.GROK_BASE_URL?.trim() || 'https://api.x.ai/v1').replace(/\/+$/, '');
  const model = process.env.GROK_MODEL?.trim() || 'grok-3-mini';
  return { apiKey, baseUrl, model };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

export function classifyFallbackReason(err: unknown): {
  reason: FallbackReason;
  badgeLabel: string;
  message: string;
} {
  if (err instanceof MissingApiKeyError) {
    return {
      reason: 'missing_key',
      badgeLabel: 'Rule-based guidance — Key not configured',
      message: 'AI key not configured. Add GEMINI_API_KEY to .env.local for live AI responses.',
    };
  }
  if (
    err instanceof GeminiTimeoutError ||
    (err instanceof Error &&
      (err.name === 'GeminiTimeoutError' || err.message.toLowerCase().includes('timed out')))
  ) {
    return {
      reason: 'timeout',
      badgeLabel: 'Rule-based guidance — Request timed out',
      message: 'The AI request timed out. Showing rule-based guidance instead.',
    };
  }
  if (err instanceof ZodError || err instanceof SyntaxError) {
    return {
      reason: 'schema_error',
      badgeLabel: 'Rule-based guidance — Response failed validation',
      message: 'The AI response failed validation. Showing rule-based guidance instead.',
    };
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (status === 429 || msg.includes('429') || msg.includes('quota') || msg.includes('rate')) {
    return {
      reason: 'rate_limit',
      badgeLabel: 'Rule-based guidance — Rate limit reached',
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  if (
    (typeof status === 'number' && status >= 400) ||
    msg.includes('fetch') ||
    msg.includes('network') ||
    msg.includes('model') ||
    msg.includes('empty')
  ) {
    return {
      reason: 'http_error',
      badgeLabel: 'Rule-based guidance — AI service rejected request',
      message:
        'The AI service rejected the request or the model is unavailable. Check your API key and model.',
    };
  }
  return {
    reason: 'unknown',
    badgeLabel: 'Rule-based guidance (AI unavailable)',
    message: 'AI service unavailable. Showing rule-based guidance instead.',
  };
}

async function callGrokJson(
  systemInstruction: string,
  userPrompt: string,
  options: { temperature: number },
): Promise<unknown> {
  const config = getGrokConfig();
  if (!config) {
    throw new MissingApiKeyError();
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: options.temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw Object.assign(new Error(`AI provider HTTP ${res.status}`), { status: res.status });
    }
    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const text = payload.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error('Empty AI response');
    }
    return JSON.parse(extractJsonText(text));
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GeminiTimeoutError();
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiJson(
  systemInstruction: string,
  userPrompt: string,
  options: { temperature: number; responseSchema: Schema },
): Promise<unknown> {
  const config = getGeminiConfig();
  if (!config) {
    if (getGrokConfig()) {
      return callGrokJson(systemInstruction, userPrompt, { temperature: options.temperature });
    }
    throw new MissingApiKeyError();
  }

  const ai = new GoogleGenAI({ apiKey: config.apiKey });
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new GeminiTimeoutError()), GEMINI_TIMEOUT_MS);
  });

  const apiPromise = ai.models.generateContent({
    model: config.model,
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: options.responseSchema,
      temperature: options.temperature,
    },
  });

  const response = await Promise.race([apiPromise, timeoutPromise]);
  const text = response.text;
  if (!text) {
    throw new Error('Empty Gemini response');
  }
  return JSON.parse(extractJsonText(text));
}

export async function generateDailyPlanWithFallback(
  input: z.infer<typeof PlanRequestSchema>,
): Promise<PlanResponse> {
  const syntheticHourly: HourlyPoint[] = input.hourlySummary.map((h, i) => ({
    time: new Date(Date.now() + i * 3600_000).toISOString(),
    hourLabel: h.hourLabel,
    usAqi: h.usAqi,
    europeanAqi: null,
    pm2_5: null,
    pm10: null,
    nitrogen_dioxide: null,
    ozone: null,
    temperatureC: h.temperatureC,
    humidityPct: null,
    windKmh: h.windKmh,
    precipitationMm: null,
    suitability: classifySuitability(h.usAqi, input.profile),
    categoryKey: 'moderate',
  }));

  const deterministic = buildDeterministicPlan(
    syntheticHourly,
    input.profile,
    input.currentUsAqi,
  );

  try {
    const rawJson = await callGeminiJson(PLAN_SYSTEM_INSTRUCTION, buildPlanPrompt(input), {
      temperature: 0.3,
      responseSchema: PLAN_RESPONSE_SCHEMA,
    });
    const parsed = GeminiPlanOutputSchema.parse(rawJson);
    return {
      isFallback: false,
      badgeLabel: 'AI-personalized from verified rules',
      summary: parsed.summary,
      slots: parsed.slots,
      reiComparison: deterministic.reiComparison,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    const info = classifyFallbackReason(err);
    console.warn(`[BreatheWise] /api/plan fallback triggered: reason=${info.reason}`);
    return {
      isFallback: true,
      fallbackReason: info.reason,
      fallbackMessage: info.message,
      badgeLabel: info.badgeLabel,
      summary: deterministic.summary,
      slots: deterministic.slots,
      reiComparison: deterministic.reiComparison,
      generatedAt: new Date().toISOString(),
    };
  }
}

export type ChatIntent =
  | 'greeting'
  | 'ventilation'
  | 'commute'
  | 'exercise'
  | 'masks'
  | 'cooking'
  | 'children'
  | 'general';

export function detectChatIntent(message: string): ChatIntent {
  const lower = message.trim().toLowerCase();
  if (
    /^(hi+|hey+|hello+|yo+|sup|good\s+(morning|afternoon|evening)|thanks?|thank\s+you)[!.,\s]*$/.test(
      lower,
    )
  ) {
    return 'greeting';
  }
  if (/\b(windows?|ventilat\w*|air out|drafts?|open)\b/.test(lower)) return 'ventilation';
  if (/\b(cook\w*|stove|gas|fry\w*|kitchen|hood|dinner|meal)\b/.test(lower)) return 'cooking';
  if (/\b(masks?|n95|kn95|ffp2|respirator\w*|cloth)\b/.test(lower)) return 'masks';
  if (/\b(child\w*|kids?|toddler\w*|baby|babies|school\w*|stroller\w*|pregnan\w*)\b/.test(lower))
    return 'children';
  if (/\b(walk\w*|run\w*|jog\w*|exercis\w*|workout\w*|gym|outdoor\w*|sports?|evening walk)\b/.test(
    lower,
  ))
    return 'exercise';
  if (/\b(commut\w*|bus|train\w*|metro|transit|cars?|driv\w*|carpool\w*|cycl\w*|bik\w*|traffic)\b/.test(
    lower,
  ))
    return 'commute';
  return 'general';
}

export function buildIntentFallbackReply(
  input: z.infer<typeof ChatRequestSchema>,
): Omit<ChatResponse, 'isFallback' | 'fallbackReason' | 'fallbackMessage' | 'badgeLabel'> {
  const { context } = input;
  const intent = detectChatIntent(input.message);
  const aqiText =
    context.usAqi !== null ? `US AQI ${context.usAqi} (${context.categoryLabel})` : context.categoryLabel;
  const header = context.liveAvailable
    ? `In ${context.locationName} (as of ${context.dataAsOf}), air quality is ${aqiText} with ${context.dominantPollutant} as the main pollutant.`
    : `Live readings for ${context.locationName} are unavailable${context.isDemo ? ' (using the demo winter-smog dataset)' : ''}; current reference is ${aqiText}.`;

  const windowNote = context.bestWindow
    ? `Cleanest modeled window: ${context.bestWindow}.`
    : 'Check the 24h forecast chart for the lowest-AQI window.';

  const lower = input.message.toLowerCase();
  const isHealthQuery =
    /cough|breath|asthma|wheez|chest|sick|headache|throat|symptom|child|pregnan/.test(lower);

  const medicalNotice = isHealthQuery
    ? 'Informational only—not medical advice. If anyone experiences shortness of breath, wheezing, chest tightness, or worsening symptoms, seek professional medical care promptly.'
    : undefined;

  switch (intent) {
    case 'greeting':
      return {
        reply: `Hi! I'm BreatheWise, your air-quality assistant for ${context.locationName}. What would you like help with today—opening windows, school commutes, masks, indoor cooking smoke, or planning outdoor exercise?`,
        actionBullets: [
          'Ask about window ventilation timing or indoor air hacks.',
          'Ask whether walking, cycling, or transit is best for your household today.',
        ],
        medicalNotice,
      };

    case 'ventilation':
      return {
        reply: `${header} ${context.ventilationAdvice} ${windowNote}`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Open opposite windows for 15–30 minutes to refresh indoor air.'
            : `Keep windows latched during peaks; wait for ${context.bestWindow ?? 'the cleanest midday window'} for a brief 5–10 minute air exchange.`,
          'Seal drafty window or door gaps with a rolled towel during Avoid hours.',
          context.hasPurifier
            ? 'Run your HEPA purifier on medium/auto with doors and windows closed.'
            : 'Avoid candles, incense, or indoor smoke so indoor air stays cleaner while sealed.',
        ],
        medicalNotice,
      };

    case 'cooking':
      return {
        reply: `${header} Cooking—especially high-heat frying or gas burners—can spike indoor PM2.5 and NO₂ even higher than outdoor smog.`,
        actionBullets: [
          'Run an externally vented range hood before lighting burners and keep pots covered with lids.',
          'Prefer boiling, steaming, pressure-cooking, or electric kettles/induction over searing.',
          'Keep bedroom doors closed while cooking and wet-wipe kitchen surfaces afterward.',
        ],
        medicalNotice,
      };

    case 'masks':
      return {
        reply: `${header} Cloth and loose surgical masks do not seal against fine ${context.dominantPollutant} particles; a snug N95, KN95, or FFP2 respirator does.`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Masks are generally unnecessary today for most people, unless you are in a sensitive group near heavy traffic.'
            : 'Wear a well-fitting N95/KN95/FFP2 respirator (pressed at the nose bridge with no cheek gaps) for essential outdoor trips.',
          'Avoid valved respirators if protecting people around you, and replace masks if damp or damaged.',
          'For children, use child-sized respirators only if they fit comfortably without breathing strain.',
        ],
        medicalNotice,
      };

    case 'children':
      return {
        reply: `${header} Children breathe faster per body weight than adults, so BreatheWise applies stricter thresholds when children are in your household.`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Outdoor play and school walks are fine today; choose side streets away from idling traffic.'
            : 'Move active play indoors and keep school runs brief—prefer transit or a carpool with cabin air set to recirculate.',
          `Target ${context.bestWindow ?? 'the lowest-AQI midday window'} for any essential outdoor time.`,
          'Keep indoor air clean: no indoor smoke/candles and wet-wipe floors where children play.',
        ],
        medicalNotice,
      };

    case 'exercise':
      return {
        reply: `${header} Vigorous exercise increases breathing depth and particle intake. Suitability right now is "${context.suitability.toUpperCase()}".`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Great conditions for an outdoor walk, run, or workout.'
            : context.suitability === 'caution'
              ? `Keep outdoor walks light and schedule them during ${context.bestWindow ?? 'the cleanest window'}; move intense cardio indoors.`
              : 'Skip outdoor runs and evening walks today—switch to an indoor mobility, bodyweight, or hallway routine.',
          'Choose parks or quiet residential streets instead of arterial roads to cut traffic NO₂ exposure.',
        ],
        medicalNotice,
      };

    case 'commute':
      return {
        reply: `${header} For commuting today (${context.suitability.toUpperCase()} conditions), prioritize lower-exposure routes and cutting solo tailpipe emissions.`,
        actionBullets: [
          context.suitability === 'avoid'
            ? 'If remote work is possible, working from home eliminates commute exposure; otherwise use transit or carpool with recirculate mode.'
            : 'Public transit or side-street walking keeps exposure lower than main-road routes.',
          'Combine errands into a single midday trip and turn off engines instead of idling.',
          context.suitability !== 'good'
            ? 'Carry an N95/FFP2 mask for walks to stops or stations.'
            : 'Great day for walking or cycling on low-traffic streets.',
        ],
        medicalNotice,
      };

    default:
      return {
        reply: `${header} Overall outdoor suitability is "${context.suitability.toUpperCase()}". ${windowNote}`,
        actionBullets: [
          context.ventilationAdvice,
          context.suitability === 'good'
            ? 'Normal outdoor routines are fine; take advantage of cleaner air for errands.'
            : 'Shorten outdoor exertion, combine trips, and wear a snug N95/FFP2 if going out.',
          'Use your Indoor Air Toolkit (range hood, lids, wet-wiping) to protect indoor baseline air.',
        ],
        medicalNotice,
      };
  }
}

export async function generateChatReplyWithFallback(
  input: z.infer<typeof ChatRequestSchema>,
): Promise<ChatResponse> {
  try {
    const rawJson = await callGeminiJson(CHAT_SYSTEM_INSTRUCTION, buildChatPrompt(input), {
      temperature: 0.7,
      responseSchema: CHAT_RESPONSE_SCHEMA,
    });
    const parsed = GeminiChatOutputSchema.parse(rawJson);
    return {
      isFallback: false,
      badgeLabel: 'Grounded AI assistant',
      reply: parsed.reply,
      actionBullets: parsed.actionBullets,
      medicalNotice: parsed.medicalNotice,
    };
  } catch (err) {
    const info = classifyFallbackReason(err);
    console.warn(`[BreatheWise] /api/chat fallback triggered: reason=${info.reason}`);
    const fallback = buildIntentFallbackReply(input);
    return {
      isFallback: true,
      fallbackReason: info.reason,
      fallbackMessage: info.message,
      badgeLabel: info.badgeLabel,
      ...fallback,
    };
  }
}
