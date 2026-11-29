import { NextResponse } from 'next/server';
import { jsonError, readJsonBodyWithLimit } from '@/lib/api-helpers';
import { generateChatReplyWithFallback } from '@/lib/gemini';
import { aiRateLimiter, getClientIp } from '@/lib/rate-limit';
import { ChatRequestSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_CHAT_BODY_BYTES = 16 * 1024;

export async function POST(request: Request): Promise<NextResponse> {
  const ip = getClientIp(request);
  const limit = aiRateLimiter.check(`chat:${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: `Too many messages. Please wait ${limit.retryAfterSec}s before sending another.`,
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSec) },
      },
    );
  }

  const bodyResult = await readJsonBodyWithLimit(request, MAX_CHAT_BODY_BYTES);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = ChatRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_CHAT_REQUEST', 'Invalid chat message or context.');
  }

  const reply = await generateChatReplyWithFallback(parsed.data);
  return NextResponse.json(reply);
}
