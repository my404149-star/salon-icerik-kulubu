'use strict';

const ALLOWED_DURATIONS = new Set([30, 90, 365]);

function isAdmin(userId, configuredIds = process.env.ADMIN_USER_IDS || '') {
  if (typeof userId !== 'string' || !userId) return false;
  return configuredIds.split(',').map(value => value.trim()).filter(Boolean).includes(userId);
}

async function createVipMembershipRequest(database, userId) {
  if (!database || typeof database.connect !== 'function') throw Object.assign(new Error('DATABASE_NOT_CONFIGURED'), { status: 503 });
  if (typeof userId !== 'string' || !userId.trim()) throw Object.assign(new Error('INVALID_USER_ID'), { status: 401 });
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO public.app_memberships (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [userId]);
    const membership = await client.query("SELECT tier, status, starts_at, expires_at FROM public.app_memberships WHERE user_id = $1 FOR UPDATE", [userId]);
    const row = membership.rows?.[0];
    const now = Date.now();
    const activeVip = row?.tier === 'vip' && row?.status === 'active' && (!row.starts_at || Date.parse(row.starts_at) <= now) && (!row.expires_at || Date.parse(row.expires_at) > now);
    if (activeVip) throw Object.assign(new Error('VIP_ALREADY_ACTIVE'), { status: 409 });
    const pending = await client.query("SELECT id FROM public.vip_membership_requests WHERE user_id = $1 AND status = 'pending' LIMIT 1", [userId]);
    if (pending.rows?.length) throw Object.assign(new Error('VIP_REQUEST_ALREADY_PENDING'), { status: 409 });
    const inserted = await client.query("INSERT INTO public.vip_membership_requests (user_id, status) VALUES ($1, 'pending') RETURNING id, user_id, status, created_at", [userId]);
    await client.query('COMMIT');
    return { created: true, request: inserted.rows?.[0] || null };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

async function listPendingMemberships(database) {
  const result = await database.query(
    "SELECT id AS request_id, user_id, 'free' AS tier, status, created_at FROM public.vip_membership_requests WHERE status = 'pending' ORDER BY created_at ASC LIMIT 100"
  );
  return result.rows || [];
}

async function approveVipMembership(database, adminUserId, targetUserId, durationDays, now = new Date()) {
  if (typeof targetUserId !== 'string' || !targetUserId.trim()) throw Object.assign(new Error('INVALID_TARGET_USER'), { status: 400 });
  if (!ALLOWED_DURATIONS.has(durationDays)) throw Object.assign(new Error('INVALID_VIP_DURATION'), { status: 400 });
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO public.app_memberships (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [targetUserId.trim()]);
    const request = await client.query("UPDATE public.vip_membership_requests SET status = 'approved', approved_by = $2, approved_at = $3, duration_days = $4 WHERE user_id = $1 AND status = 'pending' RETURNING id", [targetUserId.trim(), adminUserId, now.toISOString(), durationDays]);
    if (!request.rows?.[0]) throw Object.assign(new Error('PENDING_MEMBERSHIP_NOT_FOUND'), { status: 404 });
    const result = await client.query("UPDATE public.app_memberships SET tier = 'vip', status = 'active', starts_at = $3, expires_at = $3::timestamptz + ($4::int * interval '1 day'), approved_by = $2, updated_at = $3 WHERE user_id = $1 RETURNING user_id, tier, status, starts_at, expires_at", [targetUserId.trim(), adminUserId, now.toISOString(), durationDays]);
    await client.query('INSERT INTO public.membership_admin_audit (admin_user_id, target_user_id, action, duration_days) VALUES ($1, $2, $3, $4)', [adminUserId, targetUserId.trim(), 'vip_approved', durationDays]);
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { isAdmin, createVipMembershipRequest, listPendingMemberships, approveVipMembership };
