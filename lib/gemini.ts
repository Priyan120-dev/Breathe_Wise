import type { z } from 'zod';
import {
  callGeminiJson,
  classifyFallbackReason,
  GEMINI_TIMEOUT_MS,
  GeminiTimeoutError,
  MissingApiKeyError,
  PLAN_RESPONSE_SCHEMA,
  CHAT_RESPONSE_SCHEMA,
} from '@/lib/ai-client';
import { buildIntentFallbackReply, detectChatIntent, type ChatIntent } from '@/lib/chat-intents';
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

// Re-export public symbols for backward compatibility
export {
  classifyFallbackReason,
  detectChatIntent,
  buildIntentFallbackReply,
  MissingApiKeyError,
  GeminiTimeoutError,
  GEMINI_TIMEOUT_MS,
  PLAN_RESPONSE_SCHEMA,
  CHAT_RESPONSE_SCHEMA,
};
export type { ChatIntent };

/**
 * Generates an AI-personalized daily activity plan, falling back to verified
 * rule-based guidance if the AI provider is unconfigured, times out, or fails.
 */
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

  const deterministic = buildDeterministicPlan(syntheticHourly, input.profile, input.currentUsAqi);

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

/**
 * Generates an AI chat reply grounded in current air-quality context and rules,
 * falling back to intent-based deterministic advice on failure.
 */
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
