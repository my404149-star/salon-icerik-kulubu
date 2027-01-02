'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { FREE_DAILY_QUESTION_LIMIT, getTurkeyDate, consumeFreeDailyQuestion } = require('./daily-usage');

test('free daily question limit is three', () => {
  assert.equal(FREE_DAILY_QUESTION_LIMIT, 3);
});

test('daily usage date follows Europe/Istanbul calendar day', () => {
  assert.equal(getTurkeyDate(new Date('2027-01-01T21:30:00.000Z')), '2027-01-02');
});

test('free daily usage increments atomically and returns remaining count', async () => {
  let calls = 0;
  const database = { async query(sql, params) {
    calls += 1;
    assert.match(sql, /ON CONFLICT/);
    assert.match(sql, /request_count < \$3/);
    assert.deepEqual(params, ['user-1', '2027-01-02', 3]);
    return { rows: [{ request_count: 2 }] };
  }};
  const result = await consumeFreeDailyQuestion(database, 'user-1', new Date('2027-01-01T21:30:00Z'));
  assert.equal(calls, 1);
  assert.deepEqual(result, { allowed: true, used: 2, remaining: 1, limit: 3 });
});

test('free daily usage denies a fourth request', async () => {
  const database = { async query() { return { rows: [] }; } };
  const result = await consumeFreeDailyQuestion(database, 'user-1', new Date('2027-01-02T10:00:00Z'));
  assert.deepEqual(result, { allowed: false, used: 3, remaining: 0, limit: 3 });
});
