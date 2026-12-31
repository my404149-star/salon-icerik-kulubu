'use strict';

function createRateLimiter({
  windowMs = 60_000,
  maxRequests = 10,
  maxBuckets = 10_000,
  now = Date.now
} = {}) {
  if (!Number.isFinite(windowMs) || windowMs < 1) throw new Error('windowMs must be positive');
  if (!Number.isInteger(maxRequests) || maxRequests < 1) throw new Error('maxRequests must be a positive integer');
  if (!Number.isInteger(maxBuckets) || maxBuckets < 1) throw new Error('maxBuckets must be a positive integer');

  const buckets = new Map();

  return function check(key) {
    const id = String(key || 'unknown');
    const time = now();
    let bucket = buckets.get(id);

    if (bucket && time >= bucket.resetAt) {
      buckets.delete(id);
      bucket = undefined;
    }

    if (!bucket) {
      // Reclaim expired entries before admitting a new visitor.
      for (const [storedKey, value] of buckets) {
        if (time >= value.resetAt) buckets.delete(storedKey);
      }

      // Never evict active visitors: that would let an attacker reset
      // another visitor's quota by filling the map with new identifiers.
      if (buckets.size >= maxBuckets) {
        let earliestReset = Infinity;
        for (const value of buckets.values()) {
          if (value.resetAt < earliestReset) earliestReset = value.resetAt;
        }
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((earliestReset - time) / 1000)),
          reason: 'capacity'
        };
      }

      bucket = { count: 0, resetAt: time + windowMs };
      buckets.set(id, bucket);
    }

    bucket.count += 1;
    const allowed = bucket.count <= maxRequests;
    return {
      allowed,
      remaining: Math.max(0, maxRequests - bucket.count),
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((bucket.resetAt - time) / 1000)),
      reason: allowed ? null : 'rate'
    };
  };
}

module.exports = { createRateLimiter };
