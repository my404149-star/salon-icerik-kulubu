'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getProviderConfig, getProviderConfigs, createChatCompletion } = require('./model-provider');

const message = [{ role: 'user', content: 'Merhaba' }];
const ok = answer => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: answer } }] }) });

test('rejects missing provider configuration', () => {
  assert.throws(() => getProviderConfig({}), /MODEL_NOT_CONFIGURED/);
});

test('prefers Groq and configures OpenRouter as a free-only fallback', () => {
  const configs = getProviderConfigs({ GROQ_API_KEY: 'groq-secret', OPENROUTER_API_KEY: 'router-secret' });
  assert.equal(configs[0].name, 'groq');
  assert.equal(configs[0].baseUrl, 'https://api.groq.com/openai/v1');
  assert.equal(configs[0].model, 'openai/gpt-oss-120b');
  assert.equal(configs[1].name, 'openrouter-free');
  assert.equal(configs[1].model, 'openrouter/free');
});

test('keeps existing custom provider URL compatibility', () => {
  const config = getProviderConfig({ MODEL_BASE_URL: 'https://inference.example', MODEL_NAME: 'salon-test' });
  assert.equal(config.baseUrl, 'https://inference.example/v1');
});

test('rejects insecure remote provider URLs', () => {
  assert.throws(() => getProviderConfig({ MODEL_BASE_URL: 'http://example.com', MODEL_NAME: 'test' }), /HTTPS/);
});

test('accepts localhost for isolated development', () => {
  const config = getProviderConfig({ MODEL_BASE_URL: 'http://localhost:8000/', MODEL_NAME: 'local-model' });
  assert.equal(config.baseUrl, 'http://localhost:8000/v1');
});

test('sends an OpenAI-compatible request to Groq and returns its answer', async () => {
  let captured;
  const answer = await createChatCompletion({
    env: { GROQ_API_KEY: 'groq-secret' },
    messages: message,
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return ok('Merhaba, nasıl yardımcı olayım?');
    }
  });
  assert.equal(answer, 'Merhaba, nasıl yardımcı olayım?');
  assert.equal(captured.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(captured.options.headers.Authorization, 'Bearer groq-secret');
  assert.equal(JSON.parse(captured.options.body).model, 'openai/gpt-oss-120b');
});

test('falls back to OpenRouter free router after Groq rate limiting', async () => {
  const calls = [];
  const answer = await createChatCompletion({
    env: { GROQ_API_KEY: 'groq-secret', OPENROUTER_API_KEY: 'router-secret' },
    messages: message,
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (calls.length === 1) return { ok: false, status: 429, json: async () => ({}) };
      return ok('Yedek sağlayıcı yanıtı');
    }
  });
  assert.equal(answer, 'Yedek sağlayıcı yanıtı');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(JSON.parse(calls[1].options.body).model, 'openrouter/free');
});

test('does not fall back on invalid request errors', async () => {
  let calls = 0;
  await assert.rejects(createChatCompletion({
    env: { GROQ_API_KEY: 'groq-secret', OPENROUTER_API_KEY: 'router-secret' },
    messages: message,
    fetchImpl: async () => {
      calls += 1;
      return { ok: false, status: 400, json: async () => ({}) };
    }
  }), error => error.status === 400);
  assert.equal(calls, 1);
});

test('does not require an API key for a self-hosted local model', async () => {
  const answer = await createChatCompletion({
    env: { MODEL_BASE_URL: 'http://127.0.0.1:8000', MODEL_NAME: 'local-model' },
    messages: message,
    fetchImpl: async (_url, options) => {
      assert.equal(options.headers.Authorization, undefined);
      return ok('Selam!');
    }
  });
  assert.equal(answer, 'Selam!');
});

test('surfaces upstream HTTP status without exposing response body', async () => {
  await assert.rejects(createChatCompletion({
    env: { MODEL_BASE_URL: 'https://inference.example', MODEL_NAME: 'salon-test' },
    messages: message,
    fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'private provider detail' } }) })
  }), error => error.status === 401 && !error.message.includes('private provider detail'));
});

test('rejects an empty model answer', async () => {
  await assert.rejects(createChatCompletion({
    env: { MODEL_BASE_URL: 'https://inference.example', MODEL_NAME: 'salon-test' },
    messages: message,
    fetchImpl: async () => ok('  ')
  }), /empty answer/);
});
