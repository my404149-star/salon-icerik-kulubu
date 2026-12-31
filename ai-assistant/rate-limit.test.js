'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter } = require('./rate-limit');

test('allows requests up to the configured limit and then blocks', () => {
  let now = 1000;
  const check = createRateLimiter({ windowMs: 60_000, maxRequests: 2, now: () => now });
  const first = check('visitor-a');
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);
  const second = check('visitor-a');
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);
  const blocked = check('visitor-a');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 60);
});

test('uses separate buckets for different visitors', () => {
  const check = createRateLimiter({ maxRequests: 1 });
  assert.equal(check('visitor-a').allowed, true);
  assert.equal(check('visitor-b').allowed, true);
  assert.equal(check('visitor-a').allowed, false);
});

test('resets a visitor bucket after its time window', () => {
  let now = 1000;
  const check = createRateLimiter({ windowMs: 1000, maxRequests: 1, now: () => now });
  assert.equal(check('visitor-a').allowed, true);
  assert.equal(check('visitor-a').allowed, false);
  now = 2000;
  assert.equal(check('visitor-a').allowed, true);
});

test('rejects invalid limiter settings', () => {
  assert.throws(() => createRateLimiter({ windowMs: 0 }), /windowMs/);
  assert.throws(() => createRateLimiter({ maxRequests: 0 }), /maxRequests/);
  assert.throws(() => createRateLimiter({ maxBuckets: 0 }), /maxBuckets/);
});

test('does not grow beyond the configured bucket capacity', () => {
  let now = 1000;
  const check = createRateLimiter({ windowMs: 5000, maxBuckets: 2, now: () => now });
  assert.equal(check('visitor-a').allowed, true);
  assert.equal(check('visitor-b').allowed, true);
  const full = check('visitor-c');
  assert.equal(full.allowed, false);
  assert.equal(full.reason, 'capacity');
  assert.equal(full.retryAfterSeconds, 5);
  assert.equal(check('visitor-a').allowed, true);
});

test('reclaims expired buckets before admitting a new visitor', () => {
  let now = 1000;
  const check = createRateLimiter({ windowMs: 1000, maxBuckets: 1, now: () => now });
  assert.equal(check('visitor-a').allowed, true);
  now = 2000;
  assert.equal(check('visitor-b').allowed, true);
});
