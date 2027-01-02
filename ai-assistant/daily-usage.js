'use strict';

const FREE_DAILY_QUESTION_LIMIT = 3;

function getTurkeyDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return values.year + '-' + values.month + '-' + values.day;
}

async function consumeFreeDailyQuestion(database, userId, now = new Date(), limit = FREE_DAILY_QUESTION_LIMIT) {
  if (!database || typeof database.query !== 'function') {
    const error = new Error('USAGE_DATABASE_NOT_CONFIGURED');
    error.status = 503;
    throw error;
  }
  const usageDate = getTurkeyDate(now);
  const result = await database.query(
    `INSERT INTO public.ai_daily_usage (user_id, usage_date, request_count)
     VALUES ($1, $2::date, 1)
     ON CONFLICT (user_id, usage_date)
     DO UPDATE SET request_count = public.ai_daily_usage.request_count + 1
     WHERE public.ai_daily_usage.request_count < $3
     RETURNING request_count`,
    [userId, usageDate, limit]
  );
  if (!result.rows?.[0]) {
    return { allowed: false, used: limit, remaining: 0, limit };
  }
  const used = Number(result.rows[0].request_count);
  return { allowed: true, used, remaining: Math.max(0, limit - used), limit };
}

module.exports = { FREE_DAILY_QUESTION_LIMIT, getTurkeyDate, consumeFreeDailyQuestion };
