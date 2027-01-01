'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getClientIp } = require('./client-ip');

test('uses a valid Cloudflare client IP header', () => {
  assert.equal(getClientIp({ headers: { 'cf-connecting-ip': '203.0.113.8' }, socket: { remoteAddress: '10.0.0.1' } }), '203.0.113.8');
});

test('uses True-Client-IP when Cloudflare header is absent', () => {
  assert.equal(getClientIp({ headers: { 'true-client-ip': '2001:db8::8' }, socket: { remoteAddress: '10.0.0.1' } }), '2001:db8::8');
});

test('ignores malformed edge headers and falls back to socket address', () => {
  assert.equal(getClientIp({ headers: { 'cf-connecting-ip': 'not-an-ip', 'true-client-ip': 'spoofed' }, socket: { remoteAddress: '10.0.0.2' } }), '10.0.0.2');
});

test('does not trust caller-controlled X-Forwarded-For', () => {
  assert.equal(getClientIp({ headers: { 'x-forwarded-for': '198.51.100.77' }, socket: { remoteAddress: '10.0.0.3' } }), '10.0.0.3');
});

test('returns unknown when no valid address is available', () => {
  assert.equal(getClientIp({ headers: {}, socket: {} }), 'unknown');
});
