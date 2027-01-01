'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isAdmin, createVipMembershipRequest, listPendingMemberships, approveVipMembership } = require('./admin-membership');

test('admin access requires an exact configured user ID', () => {
  assert.equal(isAdmin('admin-1', 'admin-1,admin-2'), true);
  assert.equal(isAdmin('admin-10', 'admin-1'), false);
  assert.equal(isAdmin('admin-1', ''), false);
});

test('VIP request creates a separate pending request without changing free membership', async () => {
  const calls = [];
  const client = { async query(sql, params) {
    calls.push({sql,params});
    if (/SELECT tier/.test(sql)) return {rows:[{tier:'free',status:'active'}]};
    if (/SELECT id FROM public.vip_membership_requests/.test(sql)) return {rows:[]};
    if (/INSERT INTO public.vip_membership_requests/.test(sql)) return {rows:[{id:1,user_id:'customer-1',status:'pending'}]};
    return {rows:[]};
  }, release(){} };
  const result = await createVipMembershipRequest({async connect(){return client;}},'customer-1');
  assert.equal(result.created,true);
  assert.equal(calls.some(x=>/UPDATE public.app_memberships/.test(x.sql)),false);
  assert.equal(calls.at(-1).sql,'COMMIT');
});

test('pending VIP requests are listed from the request table', async () => {
  const database = {async query(sql) {
    assert.match(sql,/vip_membership_requests/);
    assert.match(sql,/LIMIT 100/);
    return {rows:[{user_id:'customer-1',status:'pending'}]};
  }};
  assert.equal((await listPendingMemberships(database)).length,1);
});

test('VIP approval updates the request, membership and audit entry transactionally', async () => {
  const calls=[];
  const database={async connect(){return {async query(sql,params){calls.push({sql,params});if(/RETURNING id/.test(sql))return {rows:[{id:1}]};if(/RETURNING user_id/.test(sql))return {rows:[{user_id:'customer-1',tier:'vip',status:'active'}]};return {rows:[]};},release(){}};}};
  const result=await approveVipMembership(database,'admin-1','customer-1',90,new Date('2027-01-01T00:00:00Z'));
  assert.equal(result.tier,'vip');
  assert.match(calls[2].sql,/vip_membership_requests/);
  assert.match(calls[3].sql,/UPDATE public.app_memberships/);
  assert.match(calls[4].sql,/membership_admin_audit/);
  assert.equal(calls.at(-1).sql,'COMMIT');
});

test('VIP approval rejects unsupported durations', async () => {
  let connected=false;
  await assert.rejects(approveVipMembership({async connect(){connected=true;}},'admin-1','customer-1',60),error=>error.status===400);
  assert.equal(connected,false);
});
