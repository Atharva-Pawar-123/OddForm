import Redis from "ioredis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

export interface RateLimiter {
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

/**
 * In-memory sliding/fixed window rate limiter FOR LOCAL DEV/TEST ONLY.
 * Never use as a multi-instance production limiter.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private buckets = new Map<string, { count: number; resetAtMs: number }>();

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAtMs <= now) {
      const resetAtMs = now + windowMs;
      this.buckets.set(key, { count: 1, resetAtMs });
      return { allowed: true, remaining: Math.max(0, limit - 1), resetAtMs };
    }

    if (existing.count >= limit) {
      return { allowed: false, remaining: 0, resetAtMs: existing.resetAtMs };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      resetAtMs: existing.resetAtMs,
    };
  }
}

export class RedisRateLimiter implements RateLimiter {
  constructor(private readonly redis: Redis) {}

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const fullKey = `rl:${key}`;
    const count = await this.redis.incr(fullKey);
    if (count === 1) {
      await this.redis.pexpire(fullKey, windowMs);
    }
    const ttlMs = await this.redis.pttl(fullKey);
    const resetAtMs = Date.now() + Math.max(ttlMs, 0);

    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAtMs,
    };
  }
}

let cachedLimiter: RateLimiter | null = null;

export function getRateLimiter(): RateLimiter {
  if (cachedLimiter) return cachedLimiter;

  const redisUrl = process.env.REDIS_URL;
  if (process.env.NODE_ENV === "production") {
    if (!redisUrl) {
      throw new Error("Production error: REDIS_URL is required for distributed rate limiting.");
    }
    const client = new Redis(redisUrl, { maxRetriesPerRequest: 2 });
    cachedLimiter = new RedisRateLimiter(client);
    return cachedLimiter;
  }

  if (redisUrl) {
    // Use in-memory fallback in local dev/test when local Redis isn't running
    cachedLimiter = new InMemoryRateLimiter();
    return cachedLimiter;
  }

  cachedLimiter = new InMemoryRateLimiter();
  return cachedLimiter;
}
