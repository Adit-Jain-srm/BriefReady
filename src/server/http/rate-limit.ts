/**
 * Simple in-memory sliding window rate limit (per serverless isolate).
 * Best-effort protection against accidental hammering / demo abuse.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const MAX_KEYS = 5_000;

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    if (buckets.size >= MAX_KEYS) {
      // Drop oldest half of expired/idle keys opportunistically
      for (const [k, v] of buckets) {
        if (now >= v.resetAt) buckets.delete(k);
      }
      if (buckets.size >= MAX_KEYS) {
        const first = buckets.keys().next().value;
        if (first != null) buckets.delete(first);
      }
    }
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  return { ok: true, remaining: Math.max(0, limit - bucket.count) };
}

/** Test helper — clears all buckets. */
export function resetRateLimitsForTests(): void {
  buckets.clear();
}
