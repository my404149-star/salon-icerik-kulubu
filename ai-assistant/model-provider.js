'use strict';

function normalizeBaseUrl(value, name) {
  let baseUrl = String(value || '').trim();
  while (baseUrl.endsWith('/')) baseUrl = baseUrl.slice(0, -1);
  let parsed;
  try { parsed = new URL(baseUrl); } catch { throw new Error(name + ' must be a valid URL'); }
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error(name + ' must use HTTPS outside localhost');
  }
  if (!parsed.pathname.replace(/\/$/, '').endsWith('/v1')) baseUrl += '/v1';
  return baseUrl;
}

function getProviderConfigs(env = process.env) {
  const providers = [];
  const openaiKey = String(env.OPENAI_API_KEY || '').trim();
  const groqKey = String(env.GROQ_API_KEY || '').trim();
  const openRouterKey = String(env.OPENROUTER_API_KEY || '').trim();

  if (openaiKey) {
    providers.push({
      name: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      model: String(env.OPENAI_MODEL_NAME || 'gpt-6.2-sol').trim(),
      apiKey: openaiKey
    });
  }
  if (groqKey) {
    providers.push({
      name: 'groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      model: String(env.GROQ_MODEL_NAME || 'openai/gpt-oss-20b').trim(),
      apiKey: groqKey
    });
  }
  if (openRouterKey) {
    providers.push({
      name: 'openrouter-free',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'openrouter/free',
      apiKey: openRouterKey
    });
  }
  if (env.MODEL_BASE_URL || env.MODEL_NAME || env.MODEL_API_KEY) {
    const baseUrl = normalizeBaseUrl(env.MODEL_BASE_URL, 'MODEL_BASE_URL');
    const model = String(env.MODEL_NAME || '').trim();
    if (!model) throw new Error('MODEL_NAME is not configured');
    providers.push({ name: 'custom', baseUrl, model, apiKey: String(env.MODEL_API_KEY || '').trim() });
  }
  return providers;
}

function getProviderConfig(env = process.env) {
  const providers = getProviderConfigs(env);
  if (!providers.length) throw new Error('MODEL_NOT_CONFIGURED');
  return providers[0];
}

async function requestProvider(config, { messages, maxTokens, temperature, fetchImpl }) {
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = 'Bearer ' + config.apiKey;
  const requestBody = config.name === 'openai'
    ? { model: config.model, messages, max_completion_tokens: maxTokens }
    : { model: config.model, messages, max_tokens: maxTokens, temperature };
  const response = await fetchImpl(config.baseUrl + '/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(30000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error('Model provider ' + config.name + ' returned HTTP ' + response.status);
    error.status = response.status;
    error.retryable = response.status === 408 || response.status === 409 || response.status === 429 || response.status >= 500;
    throw error;
  }
  const answer = payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
  if (typeof answer !== 'string' || !answer.trim()) {
    const error = new Error('Model provider ' + config.name + ' returned an empty answer');
    error.retryable = true;
    throw error;
  }
  return answer.trim();
}

async function createChatCompletion({ messages, maxTokens = 700, temperature = 0.7, env = process.env, fetchImpl = fetch }) {
  if (!Array.isArray(messages) || messages.length === 0) throw new Error('messages must be a non-empty array');
  const providers = getProviderConfigs(env);
  if (!providers.length) throw new Error('MODEL_NOT_CONFIGURED');

  let lastError;
  for (let index = 0; index < providers.length; index += 1) {
    try {
      return await requestProvider(providers[index], { messages, maxTokens, temperature, fetchImpl });
    } catch (error) {
      lastError = error;
      const hasFallback = index < providers.length - 1;
      const retryable = error.retryable || !Number.isInteger(error.status);
      if (!hasFallback || !retryable) throw error;
    }
  }
  throw lastError || new Error('MODEL_NOT_CONFIGURED');
}

module.exports = { getProviderConfig, getProviderConfigs, createChatCompletion };
