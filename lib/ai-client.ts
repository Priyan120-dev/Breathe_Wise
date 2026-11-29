import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { ZodError } from 'zod';
import type { FallbackReason } from '@/types';

export const GEMINI_TIMEOUT_MS = 12_000;
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const PLAN_RESPONSE_SCHEMA: Schema = {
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

export const CHAT_RESPONSE_SCHEMA: Schema = {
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

export class MissingApiKeyError extends Error {
  constructor() {
    super('GEMINI_API_KEY not configured');
    this.name = 'MissingApiKeyError';
  }
}

export class GeminiTimeoutError extends Error {
  constructor() {
    super('Gemini request timed out');
    this.name = 'GeminiTimeoutError';
  }
}

export function getGeminiConfig(): { apiKey: string; model: string } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

export function getGrokConfig(): { apiKey: string; baseUrl: string; model: string } | null {
  const apiKey = process.env.GROK_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (process.env.GROK_BASE_URL?.trim() || 'https://api.x.ai/v1').replace(/\/+$/, '');
  const model = process.env.GROK_MODEL?.trim() || 'grok-3-mini';
  return { apiKey, baseUrl, model };
}

export function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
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
      badgeLabel: 'Rule-based guidance \u2014 Key not configured',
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
      badgeLabel: 'Rule-based guidance \u2014 Request timed out',
      message: 'The AI request timed out. Showing rule-based guidance instead.',
    };
  }
  if (err instanceof ZodError || err instanceof SyntaxError) {
    return {
      reason: 'schema_error',
      badgeLabel: 'Rule-based guidance \u2014 Response failed validation',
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
      badgeLabel: 'Rule-based guidance \u2014 Rate limit reached',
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
      badgeLabel: 'Rule-based guidance \u2014 AI service rejected request',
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

export async function callGrokJson(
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

export async function callGeminiJson(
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
