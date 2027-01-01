'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getMembership } = require('./membership');

function fakeDatabase(initialRow) {
  let row = initialRow ? { ...initialRow } : null;
  const calls = [];
  return {
    calls,
    async query(sql, params) {
      calls.push({ sql, params });
      assert.deepEqual(params, ['user-1']);
      if (/^INSERT INTO public\\.app_memberships/i.test(sql)) {
        if (!row) {
          row = {
            tier: 'free',
            status: 'active',
            starts_at: new Date(0).toISOString(),
            expires_at: null
          };
        }
        return { rows: [], rowCount: 1 };
      }
      assert.match(sql, /WHERE user_id = \\$1/);
      return { rows: row ? [row] : [] };
    }
  };
}

test('persists a default free membership record for a new authenticated user', async () => {
  const database = fakeDatabase(null);
  const membership = await getMembership(database, 'user-1', Date.parse('2026-12-31T00:00:00Z'));
  assert.deepEqual(membership, { tier: 'free', status: 'active', expiresAt: null });
  assert.equal(database.calls.length, 2);
  assert.match(database.calls[0].sql, /INSERT INTO public\\.app_memberships/);
  assert.match(database.calls[0].sql, /ON CONFLICT \\(user_id\\) DO NOTHING/);
});

test('keeps an existing active VIP membership unchanged', async () => {
  const database = fakeDatabase({
    tier: 'vip',
    status: 'active',
    starts_at: '2026-12-01T00:00:00Z',
    expires_at: '2027-01-31T00:00:00Z'
  });
  const membership = await getMembership(database, 'user-1', Date.parse('2026-12-31T00:00:00Z'));
  assert.equal(membership.tier, 'vip');
  assert.equal(membership.status, 'active');
  assert.match(database.calls[0].sql, /ON CONFLICT \\(user_id\\) DO NOTHING/);
});

test('downgrades expired VIP membership to active free access', async () => {
  const membership = await getMembership(fakeDatabase({
    tier: 'vip',
    status: 'active',
    starts_at: '2026-11-01T00:00:00Z',
    expires_at: '2026-12-01T00:00:00Z'
  }), 'user-1', Date.parse('2026-12-31T00:00:00Z'));
  assert.equal(membership.tier, 'free');
  assert.equal(membership.status, 'active');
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

test('fails closed if the database does not return the inserted membership row', async () => {
  const database = {
    async query(sql) {
      if (/^INSERT INTO public\\.app_memberships/i.test(sql)) return { rows: [] };
      return { rows: [] };
    }
  };
  await assert.rejects(getMembership(database, 'user-1'), error => error.status === 503);
});
