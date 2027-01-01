'use strict';

async function getMembership(database, userId, now = Date.now()) {
  if (!database || typeof database.query !== 'function') {
    const error = new Error('MEMBERSHIP_DATABASE_NOT_CONFIGURED');
    error.status = 503;
    throw error;
  }
  if (typeof userId !== 'string' || !userId.trim()) {
    const error = new Error('INVALID_USER_ID');
    error.status = 401;
    throw error;
  }

  // Create the default free-membership record on first authenticated account access.
  // ON CONFLICT keeps existing VIP or administrative membership decisions untouched.
  await database.query(
    'INSERT INTO public.app_memberships (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING',
    [userId]
  );

  const result = await database.query(
    'SELECT tier, status, starts_at, expires_at FROM public.app_memberships WHERE user_id = $1 LIMIT 1',
    [userId]
  );
  const row = result.rows && result.rows[0];
  if (!row) {
    const error = new Error('MEMBERSHIP_RECORD_NOT_AVAILABLE');
    error.status = 503;
    throw error;
  }

  const startsAt = row.starts_at ? Date.parse(row.starts_at) : 0;
  const expiresAt = row.expires_at ? Date.parse(row.expires_at) : null;
  const validStart = Number.isFinite(startsAt) && startsAt <= now;
  const validExpiry = expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > now);
  const activeRecord = row.status === 'active' && validStart;
  const currentlyActive = activeRecord && validExpiry;
  const isVip = row.tier === 'vip' && currentlyActive;

  // An otherwise-active VIP record that reaches its expiry falls back to
  // the free tier; it must not lock the customer out of their free account.
  const isExpiredVip = row.tier === 'vip' && activeRecord && expiresAt !== null
    && Number.isFinite(expiresAt) && expiresAt <= now;
  const freeAccessActive = currentlyActive || isExpiredVip;

  return {
    tier: isVip ? 'vip' : 'free',
    status: freeAccessActive ? 'active' : 'inactive',
    expiresAt: expiresAt === null || !Number.isFinite(expiresAt) ? null : new Date(expiresAt).toISOString()
  };
}

module.exports = { getMembership };
