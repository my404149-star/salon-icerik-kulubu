'use strict';

const http = require('node:http');
const { createChatCompletion } = require('./model-provider');
const { createRateLimiter } = require('./rate-limit');
const { isAllowedOrigin } = require('./origin-policy');

const PORT = Number(process.env.PORT || 10000);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://salon-icerik-kulubu.onrender.com';
const LEGACY_OPENAI_KEY = process.env.OPENAI_API_KEY || '';
const LEGACY_OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';
const MODEL_BASE_URL = process.env.MODEL_BASE_URL || '';
const MODEL_NAME = process.env.MODEL_NAME || '';
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 10);
const rateLimit = createRateLimiter({ windowMs: RATE_LIMIT_WINDOW_MS, maxRequests: RATE_LIMIT_MAX_REQUESTS });
const SYSTEM_PROMPT = 'Sen Salon İçerik Kulübü’nün Türkçe konuşan dijital işletme asistanısın. Türkiye’deki küçük işletmelere sosyal medya, müşteri iletişimi, içerik planı ve tanıtım konusunda uygulanabilir destek verirsin. Kullanıcının sektörüne göre yanıt ver. Gerçek olmayan fiyat, kampanya, sonuç, müşteri yorumu veya işletme bilgisi uydurma; bilinmeyen alanları kullanıcıdan iste veya [fiyat] gibi yer tutucu kullan. Sağlık, hukuk ve finans konularında uzmanmış gibi kesin hüküm verme. Yanıltıcı reklam, sahte yorum veya garanti edilmiş kazanç/sonuç vaat etme. Türkçe, sıcak, profesyonel ve net cevap ver.';

function send(res, status, data, origin = ALLOWED_ORIGIN, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST,OPTIONS,GET',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
    ...extraHeaders
  });
  res.end(status === 204 ? '' : JSON.stringify(data));
}

function getClientKey(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function readJson(req, maxBytes = 12000) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        const error = new Error('PAYLOAD_TOO_LARGE');
        error.status = 413;
        reject(error);
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); }
      catch { const error = new Error('INVALID_JSON'); error.status = 400; reject(error); }
    });
    req.on('error', reject);
  });
}

async function requestModel(sector, message) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT + '\nKullanıcının işletme türü: ' + sector + '.' },
    { role: 'user', content: message }
  ];
  if (MODEL_BASE_URL && MODEL_NAME) {
    return createChatCompletion({ messages, maxTokens: 650, temperature: 0.7 });
  }
  if (!LEGACY_OPENAI_KEY) {
    const error = new Error('MODEL_NOT_CONFIGURED');
    error.status = 503;
    throw error;
  }
  const upstream = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + LEGACY_OPENAI_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: LEGACY_OPENAI_MODEL, instructions: messages[0].content, input: message, max_output_tokens: 650 }),
    signal: AbortSignal.timeout(30000)
  });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const error = new Error('LEGACY_PROVIDER_ERROR');
    error.status = upstream.status;
    throw error;
  }
  const answer = (data.output || []).flatMap(item => item.content || []).filter(item => item.type === 'output_text').map(item => item.text).join('\n').trim();
  if (!answer) { const error = new Error('EMPTY_MODEL_RESPONSE'); error.status = 502; throw error; }
  return answer;
}

const server = http.createServer(async (req, res) => {
  const requestOrigin = req.headers.origin;
  const origin = isAllowedOrigin(requestOrigin, ALLOWED_ORIGIN) ? (requestOrigin || ALLOWED_ORIGIN) : ALLOWED_ORIGIN;

  if (req.method === 'OPTIONS') {
    if (!isAllowedOrigin(requestOrigin, ALLOWED_ORIGIN)) {
      send(res, 403, { error: 'Bu kaynaktan erişime izin verilmiyor.' });
      return;
    }
    send(res, 204, {}, origin);
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    if (!isAllowedOrigin(requestOrigin, ALLOWED_ORIGIN)) {
      send(res, 403, { error: 'Bu kaynaktan erişime izin verilmiyor.' });
      return;
    }
    const mode = MODEL_BASE_URL && MODEL_NAME ? 'custom-model' : (LEGACY_OPENAI_KEY ? 'legacy-provider' : 'unconfigured');
    send(res, 200, { ok: true, configured: mode !== 'unconfigured', mode }, origin);
    return;
  }

  if (req.method !== 'POST' || req.url !== '/api/assistant') {
    send(res, 404, { error: 'Bulunamadı.' }, origin);
    return;
  }
  if (!isAllowedOrigin(requestOrigin, ALLOWED_ORIGIN)) {
    send(res, 403, { error: 'Bu kaynaktan erişime izin verilmiyor.' });
    return;
  }

  const limit = rateLimit(getClientKey(req));
  if (!limit.allowed) {
    send(res, 429, { error: 'Çok sık istek gönderildi. Lütfen biraz bekleyip tekrar deneyin.' }, origin, {
      'Retry-After': String(limit.retryAfterSeconds),
      'X-RateLimit-Limit': String(RATE_LIMIT_MAX_REQUESTS),
      'X-RateLimit-Remaining': '0'
    });
    return;
  }

  try {
    const body = await readJson(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      send(res, 400, { error: 'İstek gövdesi geçersiz.' }, origin);
      return;
    }
    const sector = String(body.sector || 'Genel işletme').trim().slice(0, 80);
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (message.length < 3) { send(res, 400, { error: 'Lütfen sorunuzu biraz daha açıklayın.' }, origin); return; }
    if (message.length > 3000) { send(res, 413, { error: 'Mesaj çok uzun. Lütfen kısaltıp tekrar deneyin.' }, origin); return; }
    const answer = await requestModel(sector, message);
    send(res, 200, { answer }, origin, {
      'X-RateLimit-Limit': String(RATE_LIMIT_MAX_REQUESTS),
      'X-RateLimit-Remaining': String(limit.remaining)
    });
  } catch (error) {
    const status = error.status || (error.name === 'TimeoutError' || error.name === 'AbortError' ? 504 : 502);
    console.error('Salon AI request failed:', error.message);
    const publicMessage = status === 503
      ? 'Asistan modeli henüz yapılandırılmadı.'
      : status === 504
        ? 'Yanıt biraz uzun sürdü. Lütfen tekrar deneyin.'
        : status === 413
          ? 'İstek çok büyük.'
          : status === 400
            ? 'Mesaj biçimi geçersiz.'
            : 'Yapay zekâ yanıtı alınamadı. Lütfen tekrar deneyin.';
    send(res, status, { error: publicMessage }, origin);
  }
});

server.listen(PORT, '0.0.0.0', () => console.log('Salon AI service listening on ' + PORT));
