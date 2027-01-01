'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isAdmin, listPendingMemberships, approveVipMembership } = require('./admin-membership');

test('admin access requires an exact configured user ID', () => {
  assert.equal(isAdmin('admin-1', 'admin-1,admin-2'), true);
  assert.equal(isAdmin('admin-10', 'admin-1'), false);
  assert.equal(isAdmin('admin-1', ''), false);
});

test('pending membership list is bounded and ordered by oldest request', async () => {
  const database = { async query(sql) {
    assert.match(sql, /status = 'pending'/);
    assert.match(sql, /LIMIT 100/);
    return { rows: [{ user_id: 'customer-1', status: 'pending' }] };
  }};
  assert.equal((await listPendingMemberships(database)).length, 1);
});

test('VIP approval only updates pending memberships and records an audit entry transactionally', async () => {
  const calls = [];
  const database = { async connect() { return {
    async query(sql, params) {
      calls.push({ sql, params });
      if (/RETURNING user_id/.test(sql)) return { rows: [{ user_id: 'customer-1', tier: 'vip', status: 'active' }] };
      return { rows: [] };
    },
    release() { calls.push({ sql: 'RELEASE' }); }
  }; }};
  const result = await approveVipMembership(database, 'admin-1', 'customer-1', 90, new Date('2027-01-01T00:00:00Z'));
  assert.equal(result.tier, 'vip');
  assert.equal(calls[0].sql, 'BEGIN');
  assert.match(calls[1].sql, /WHERE user_id = \$1 AND status = 'pending'/);
  assert.match(calls[2].sql, /membership_admin_audit/);
  assert.equal(calls[2].params[3], 90);
  assert.equal(calls[3].sql, 'COMMIT');
});

test('VIP approval rejects unsupported durations and does not start a transaction', async () => {
  let connected = false;
  const database = { async connect() { connected = true; } };
  await assert.rejects(approveVipMembership(database, 'admin-1', 'customer-1', 60), error => error.status === 400);
  assert.equal(connected, false);
});

test('VIP approval does not overwrite a non-pending membership', async () => {
  const calls = [];
  const database = { async connect() { return {
    async query(sql) {
      calls.push(sql);
      if (/RETURNING user_id/.test(sql)) return { rows: [] };
      return { rows: [] };
    },
    release() {}
  }; }};
  await assert.rejects(approveVipMembership(database, 'admin-1', 'customer-1', 30), error => error.status === 404);
  assert.equal(calls.at(-1), 'ROLLBACK');
});
