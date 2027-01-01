'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowedOrigin } = require('./origin-policy');

test('allows the configured browser origin', () => {
  assert.equal(isAllowedOrigin('https://example.com', 'https://example.com'), true);
});

test('rejects a different browser origin', () => {
  assert.equal(isAllowedOrigin('https://attacker.example', 'https://example.com'), false);
});

test('allows requests without an Origin header for non-browser clients', () => {
  assert.equal(isAllowedOrigin(undefined, 'https://example.com'), true);
});
