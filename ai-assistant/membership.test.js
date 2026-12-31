'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getMembership } = require('./membership');

function fakeDatabase(row) {
  return {
    async query(sql, params) {
      assert.match(sql, /WHERE user_id = \$1/);
      assert.deepEqual(params, ['user-1']);
      return { rows: row ? [row] : [] };
    }
  };
}

test('defaults a new user to free membership', async () => {
  const membership = await getMembership(fakeDatabase(null), 'user-1', Date.parse('2026-12-31T00:00:00Z'));
  assert.deepEqual(membership, { tier: 'free', status: 'active', expiresAt: null });
});

test('grants VIP only while the approved membership is active', async () => {
  const membership = await getMembership(fakeDatabase({
    tier: 'vip',
    status: 'active',
    starts_at: '2026-12-01T00:00:00Z',
    expires_at: '2027-01-31T00:00:00Z'
  }), 'user-1', Date.parse('2026-12-31T00:00:00Z'));
  assert.equal(membership.tier, 'vip');
  assert.equal(membership.status, 'active');
});

test('downgrades expired VIP membership to free', async () => {
  const membership = await getMembership(fakeDatabase({
    tier: 'vip',
    status: 'active',
    starts_at: '2026-11-01T00:00:00Z',
    expires_at: '2026-12-01T00:00:00Z'
  }), 'user-1', Date.parse('2026-12-31T00:00:00Z'));
  assert.equal(membership.tier, 'free');
  assert.equal(membership.status, 'inactive');
});

test('does not grant VIP to pending or suspended records', async () => {
  for (const status of ['pending', 'suspended', 'expired']) {
    const membership = await getMembership(fakeDatabase({
      tier: 'vip',
      status,
      starts_at: '2026-12-01T00:00:00Z',
      expires_at: null
    }), 'user-1', Date.parse('2026-12-31T00:00:00Z'));
    assert.equal(membership.tier, 'free');
  }
});

test('rejects missing database and invalid user ids', async () => {
  await assert.rejects(getMembership(null, 'user-1'), error => error.status === 503);
  await assert.rejects(getMembership(fakeDatabase(null), ''), error => error.status === 401);
});

test('fails closed on malformed membership dates without throwing during serialization', async () => {
  const membership = await getMembership(fakeDatabase({
    tier: 'vip',
    status: 'active',
    starts_at: '2026-12-01T00:00:00Z',
    expires_at: 'not-a-valid-date'
  }), 'user-1', Date.parse('2026-12-31T00:00:00Z'));
  assert.deepEqual(membership, { tier: 'free', status: 'inactive', expiresAt: null });
});
