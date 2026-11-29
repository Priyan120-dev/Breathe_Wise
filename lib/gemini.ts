import { GoogleGenAI } from '@google/genai';
import type { z } from 'zod';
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
import type { ChatResponse, HourlyPoint, PlanResponse } from '@/types';

const GEMINI_TIMEOUT_MS = 12_000;
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function getGeminiConfig(): { apiKey: string; model: string } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

async function callGeminiJson(
  systemInstruction: string,
  userPrompt: string,
): Promise<unknown> {
  const config = getGeminiConfig();
  if (!config) {
    throw new Error('GEMINI_API_KEY not configured');
  }

  const ai = new GoogleGenAI({ apiKey: config.apiKey });
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('Gemini request timed out')), GEMINI_TIMEOUT_MS);
  });

  const apiPromise = ai.models.generateContent({
    model: config.model,
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      temperature: 0.3,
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
    const rawJson = await callGeminiJson(PLAN_SYSTEM_INSTRUCTION, buildPlanPrompt(input));
    const parsed = GeminiPlanOutputSchema.parse(rawJson);
    return {
      isFallback: false,
      badgeLabel: 'AI-personalized from verified rules',
      summary: parsed.summary,
      slots: parsed.slots,
      reiComparison: deterministic.reiComparison,
      generatedAt: new Date().toISOString(),
    };
  } catch {
    return {
      isFallback: true,
      badgeLabel: 'Rule-based guidance (AI unavailable)',
      summary: deterministic.summary,
      slots: deterministic.slots,
      reiComparison: deterministic.reiComparison,
      generatedAt: new Date().toISOString(),
    };
  }
}

export async function generateChatReplyWithFallback(
  input: z.infer<typeof ChatRequestSchema>,
): Promise<ChatResponse> {
  try {
    const rawJson = await callGeminiJson(CHAT_SYSTEM_INSTRUCTION, buildChatPrompt(input));
    const parsed = GeminiChatOutputSchema.parse(rawJson);
    return {
      isFallback: false,
      badgeLabel: 'Grounded AI assistant',
      reply: parsed.reply,
      actionBullets: parsed.actionBullets,
      medicalNotice: parsed.medicalNotice,
    };
  } catch {
    const { context } = input;
    const statusLine = context.liveAvailable
      ? `For ${context.locationName} (as of ${context.dataAsOf}), current air quality is ${context.categoryLabel}${context.usAqi !== null ? ` (US AQI ${context.usAqi})` : ''}, with ${context.dominantPollutant} as the dominant pollutant.`
      : `Live air-quality readings are currently unavailable${context.isDemo ? ' (showing demo winter-smog data)' : ''}.`;

    const lower = input.message.toLowerCase();
    const isHealthQuery = /cough|breath|asthma|wheez|chest|sick|headache|throat|symptom|child|pregnan/.test(
      lower,
    );

    return {
      isFallback: true,
      badgeLabel: 'Rule-based guidance (AI unavailable)',
      reply: `${statusLine} ${context.ventilationAdvice}`,
      actionBullets: [
        context.suitability === 'good'
          ? 'Normal outdoor activity is fine; air out rooms for 15–30 minutes.'
          : 'Shift vigorous exercise indoors and prefer the cleanest 2-hour window for errands.',
        'Use a range hood and pot lids when cooking, and wet-wipe surfaces instead of dry sweeping.',
        context.suitability === 'avoid'
          ? 'Wear a snug N95/KN95/FFP2 respirator if you must go outside.'
          : 'Check the hourly chart before scheduling school runs or commutes.',
      ],
      medicalNotice: isHealthQuery
        ? 'Informational only—not medical advice. If anyone experiences shortness of breath, wheezing, chest tightness, or worsening symptoms, seek professional medical care promptly.'
        : undefined,
    };
  }
}
