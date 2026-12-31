'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getProviderConfig, createChatCompletion } = require('./model-provider');

test('rejects missing provider configuration', () => {
  assert.throws(() => getProviderConfig({}), /MODEL_BASE_URL/);
});

test('rejects insecure remote provider URLs', () => {
  assert.throws(() => getProviderConfig({ MODEL_BASE_URL: 'http://example.com', MODEL_NAME: 'test' }), /HTTPS/);
});

test('accepts localhost for isolated development', () => {
  const config = getProviderConfig({ MODEL_BASE_URL: 'http://localhost:8000/', MODEL_NAME: 'local-model' });
  assert.equal(config.baseUrl, 'http://localhost:8000');
});

test('sends an OpenAI-compatible request and returns its answer', async () => {
  let captured;
  const answer = await createChatCompletion({
    env: { MODEL_BASE_URL: 'https://inference.example', MODEL_NAME: 'salon-test', MODEL_API_KEY: 'test-secret' },
    messages: [{ role: 'user', content: 'Merhaba' }],
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Merhaba, nasıl yardımcı olayım?' } }] }) };
    }
  });
  assert.equal(answer, 'Merhaba, nasıl yardımcı olayım?');
  assert.equal(captured.url, 'https://inference.example/v1/chat/completions');
  assert.equal(captured.options.headers.Authorization, 'Bearer test-secret');
  assert.equal(JSON.parse(captured.options.body).model, 'salon-test');
});

test('does not require an API key for a self-hosted local model', async () => {
  const answer = await createChatCompletion({
    env: { MODEL_BASE_URL: 'http://127.0.0.1:8000', MODEL_NAME: 'local-model' },
    messages: [{ role: 'user', content: 'Selam' }],
    fetchImpl: async (_url, options) => {
      assert.equal(options.headers.Authorization, undefined);
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Selam!' } }] }) };
    }
  });
  assert.equal(answer, 'Selam!');
});

test('surfaces upstream HTTP status without exposing response body', async () => {
  await assert.rejects(createChatCompletion({
    env: { MODEL_BASE_URL: 'https://inference.example', MODEL_NAME: 'salon-test' },
    messages: [{ role: 'user', content: 'Merhaba' }],
    fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'private provider detail' } }) })
  }), error => error.status === 429 && !error.message.includes('private provider detail'));
});

test('rejects an empty model answer', async () => {
  await assert.rejects(createChatCompletion({
    env: { MODEL_BASE_URL: 'https://inference.example', MODEL_NAME: 'salon-test' },
    messages: [{ role: 'user', content: 'Merhaba' }],
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '  ' } }] }) })
  }), /empty answer/);
});
