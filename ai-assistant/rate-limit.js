'use strict';

function createRateLimiter({ windowMs = 60_000, maxRequests = 10, now = Date.now } = {}) {
  if (!Number.isFinite(windowMs) || windowMs < 1) throw new Error('windowMs must be positive');
  if (!Number.isInteger(maxRequests) || maxRequests < 1) throw new Error('maxRequests must be a positive integer');
  const buckets = new Map();

  return function check(key) {
    const id = String(key || 'unknown');
    const time = now();
    let bucket = buckets.get(id);
    if (!bucket || time >= bucket.resetAt) {
      bucket = { count: 0, resetAt: time + windowMs };
      buckets.set(id, bucket);
    }
    bucket.count += 1;

    if (buckets.size > 10_000) {
      for (const [storedKey, value] of buckets) {
        if (time >= value.resetAt) buckets.delete(storedKey);
      }
    }

    const allowed = bucket.count <= maxRequests;
    return {
      allowed,
      remaining: Math.max(0, maxRequests - bucket.count),
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((bucket.resetAt - time) / 1000))
    };
  };
}

module.exports = { createRateLimiter };
