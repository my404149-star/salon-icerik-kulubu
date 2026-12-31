'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { readJson } = require('./request-body');

test('parses a valid JSON request body', async () => {
  const body = await readJson(Readable.from(['{"message":"Merhaba"}']));
  assert.deepEqual(body, { message: 'Merhaba' });
});

test('rejects malformed JSON with status 400', async () => {
  await assert.rejects(
    readJson(Readable.from(['{"message":'])),
    error => error.status === 400 && error.message === 'INVALID_JSON'
  );
});

test('rejects an oversized body with 413 after consuming the stream', async () => {
  let streamEnded = false;
  const request = Readable.from(['12345', '67890']);
  request.on('end', () => { streamEnded = true; });

  await assert.rejects(
    readJson(request, 8),
    error => error.status === 413 && error.message === 'PAYLOAD_TOO_LARGE'
  );
  assert.equal(streamEnded, true);
});

test('counts bytes correctly when a UTF-8 character spans chunks', async () => {
  const character = Buffer.from('ğ');
  const body = Buffer.concat([
    Buffer.from('{"value":"'),
    character.subarray(0, 1),
    character.subarray(1),
    Buffer.from('"}')
  ]);
  const parsed = await readJson(Readable.from([
    body.subarray(0, 11),
    body.subarray(11, 12),
    body.subarray(12)
  ]), body.length);
  assert.deepEqual(parsed, { value: 'ğ' });
});

test('rejects invalid maximum byte settings', async () => {
  await assert.rejects(readJson(Readable.from(['{}']), 0), /maxBytes/);
});
