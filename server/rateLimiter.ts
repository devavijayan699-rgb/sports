export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Pure, deterministic sliding-window rate limiter for authentication & public form endpoints.
 * Keeps bounded in-memory buckets with automatic expiry cleanup.
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;

  constructor(maxAttempts: number, windowMs: number) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
  }

  public check(key: string, nowMs = Date.now()): RateLimitCheckResult {
    const recent = this.prune(key, nowMs);
    if (recent.length >= this.maxAttempts) {
      const oldest = recent[0];
      const retryMs = Math.max(1000, this.windowMs - (nowMs - oldest));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryMs / 1000),
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, this.maxAttempts - recent.length),
      retryAfterSeconds: 0,
    };
  }

  public recordAttempt(key: string, nowMs = Date.now()): RateLimitCheckResult {
    const recent = this.prune(key, nowMs);
    recent.push(nowMs);
    this.buckets.set(key, recent);
    if (recent.length >= this.maxAttempts) {
      const oldest = recent[0];
      const retryMs = Math.max(1000, this.windowMs - (nowMs - oldest));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryMs / 1000),
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, this.maxAttempts - recent.length),
      retryAfterSeconds: 0,
    };
  }

  public clear(key: string): void {
    this.buckets.delete(key);
  }

  private prune(key: string, nowMs: number): number[] {
    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((ts) => nowMs - ts < this.windowMs);
    if (recent.length === 0) {
      this.buckets.delete(key);
    } else {
      this.buckets.set(key, recent);
    }
    return recent;
  }
}
