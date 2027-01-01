'use strict';

function getProviderConfig(env = process.env) {
  let baseUrl = String(env.MODEL_BASE_URL || '').trim();
  while (baseUrl.endsWith('/')) baseUrl = baseUrl.slice(0, -1);
  const model = String(env.MODEL_NAME || '').trim();
  const apiKey = String(env.MODEL_API_KEY || '').trim();
  if (!baseUrl) throw new Error('MODEL_BASE_URL is not configured');
  if (!model) throw new Error('MODEL_NAME is not configured');
  let parsed;
  try { parsed = new URL(baseUrl); } catch { throw new Error('MODEL_BASE_URL must be a valid URL'); }
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('MODEL_BASE_URL must use HTTPS outside localhost');
  }
  return { baseUrl, model, apiKey };
}

async function createChatCompletion({ messages, maxTokens = 700, temperature = 0.7, env = process.env, fetchImpl = fetch }) {
  if (!Array.isArray(messages) || messages.length === 0) throw new Error('messages must be a non-empty array');
  const config = getProviderConfig(env);
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = 'Bearer ' + config.apiKey;
  const response = await fetchImpl(config.baseUrl + '/v1/chat/completions', {
    method: 'POST',
    headers,
    body: JSON.stringify({ model: config.model, messages, max_tokens: maxTokens, temperature }),
    signal: AbortSignal.timeout(30000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error('Model provider returned HTTP ' + response.status);
    err.status = response.status;
    throw err;
  }
  const answer = payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('Model provider returned an empty answer');
  return answer.trim();
}

module.exports = { getProviderConfig, createChatCompletion };