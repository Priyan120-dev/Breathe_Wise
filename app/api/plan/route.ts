import { NextResponse } from 'next/server';
import { jsonError, readJsonBodyWithLimit } from '@/lib/api-helpers';
import { generateDailyPlanWithFallback } from '@/lib/gemini';
import { aiRateLimiter, getClientIp } from '@/lib/rate-limit';
import { PlanRequestSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MAX_PLAN_BODY_BYTES = 32 * 1024;

export async function POST(request: Request): Promise<NextResponse> {
  const ip = getClientIp(request);
  const limit = aiRateLimiter.check(`plan:${ip}`);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: `Too many requests. Please wait ${limit.retryAfterSec}s before regenerating.`,
        },
      },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSec) },
      },
    );
  }

  const bodyResult = await readJsonBodyWithLimit(request, MAX_PLAN_BODY_BYTES);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = PlanRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_PLAN_REQUEST', 'Invalid plan request payload.');
  }

  const plan = await generateDailyPlanWithFallback(parsed.data);
  return NextResponse.json(plan);
}
