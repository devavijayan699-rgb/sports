import test from 'node:test';
import assert from 'node:assert/strict';
import { SlidingWindowRateLimiter } from './rateLimiter';

test('SlidingWindowRateLimiter allows attempts up to limit, blocks excess with retryAfterSeconds, and resets after window or clear', () => {
  const limiter = new SlidingWindowRateLimiter(3, 60_000);
  const key = 'login:127.0.0.1:admin';
  const t0 = 1_700_000_000_000;

  assert.equal(limiter.check(key, t0).allowed, true);
  assert.equal(limiter.check(key, t0).remaining, 3);

  assert.equal(limiter.recordAttempt(key, t0).allowed, true);
  assert.equal(limiter.recordAttempt(key, t0 + 1_000).allowed, true);
  const third = limiter.recordAttempt(key, t0 + 2_000);
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);
  assert.ok(third.retryAfterSeconds >= 58 && third.retryAfterSeconds <= 60);

  const blocked = limiter.check(key, t0 + 10_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 50);

  // After sliding window expires from oldest timestamp (t0), 2 attempts remain active -> 1 slot left
  const afterWindow = limiter.check(key, t0 + 60_500);
  assert.equal(afterWindow.allowed, true);
  assert.equal(afterWindow.remaining, 1);

  // Explicit clear immediately resets bucket
  limiter.clear(key);
  assert.equal(limiter.check(key, t0 + 61_000).remaining, 3);
});
