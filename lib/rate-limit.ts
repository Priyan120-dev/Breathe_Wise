interface RateLimitEntry {
  timestamps: number[];
}

/**
 * Simple in-memory per-IP sliding-window rate limiter for AI routes.
 * Note: Suitable for single-instance / hackathon demo deployments;
 * production multi-instance deployments should use a shared store (e.g., Redis/Upstash).
 */
export class InMemoryRateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 15, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(
    key: string,
    nowMs = Date.now(),
  ): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const cutoff = nowMs - this.windowMs;
    const entry = this.store.get(key);
    const valid = entry ? entry.timestamps.filter((t) => t > cutoff) : [];

    if (valid.length >= this.maxRequests) {
      const oldest = valid[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.store.set(key, { timestamps: valid });
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    valid.push(nowMs);
    this.store.set(key, { timestamps: valid });

    // Opportunistic cleanup when map grows large
    if (this.store.size > 500) {
      for (const [k, v] of this.store.entries()) {
        if (v.timestamps.every((t) => t <= cutoff)) {
          this.store.delete(k);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - valid.length),
      retryAfterSec: 0,
    };
  }

  reset(): void {
    this.store.clear();
  }
}

export const aiRateLimiter = new InMemoryRateLimiter(20, 60_000);

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || '127.0.0.1';
}
