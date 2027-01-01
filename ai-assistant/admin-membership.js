'use strict';

const ALLOWED_DURATIONS = new Set([30, 90, 365]);

function isAdmin(userId, configuredIds = process.env.ADMIN_USER_IDS || '') {
  if (typeof userId !== 'string' || !userId) return false;
  return configuredIds.split(',').map(value => value.trim()).filter(Boolean).includes(userId);
}

async function listPendingMemberships(database) {
  const result = await database.query(
    "SELECT user_id, tier, status, created_at FROM public.app_memberships WHERE status = 'pending' ORDER BY created_at ASC LIMIT 100"
  );
  return result.rows || [];
}

async function approveVipMembership(database, adminUserId, targetUserId, durationDays, now = new Date()) {
  if (typeof targetUserId !== 'string' || !targetUserId.trim()) {
    const error = new Error('INVALID_TARGET_USER');
    error.status = 400;
    throw error;
  }
  if (!ALLOWED_DURATIONS.has(durationDays)) {
    const error = new Error('INVALID_VIP_DURATION');
    error.status = 400;
    throw error;
  }
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      "UPDATE public.app_memberships SET tier = 'vip', status = 'active', starts_at = $3, expires_at = $3::timestamptz + ($4::int * interval '1 day'), approved_by = $2, updated_at = $3 WHERE user_id = $1 AND status = 'pending' RETURNING user_id, tier, status, starts_at, expires_at",
      [targetUserId.trim(), adminUserId, now.toISOString(), durationDays]
    );
    if (!result.rows || !result.rows[0]) {
      const error = new Error('PENDING_MEMBERSHIP_NOT_FOUND');
      error.status = 404;
      throw error;
    }
    await client.query(
      'INSERT INTO public.membership_admin_audit (admin_user_id, target_user_id, action, duration_days) VALUES ($1, $2, $3, $4)',
      [adminUserId, targetUserId.trim(), 'vip_approved', durationDays]
    );
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { isAdmin, listPendingMemberships, approveVipMembership };
