'use strict';

const http = require('node:http');
const { createChatCompletion, getProviderConfigs } = require('./model-provider');
const { createRateLimiter } = require('./rate-limit');
const { isAllowedOrigin } = require('./origin-policy');
const { readJson } = require('./request-body');
const { getClientIp } = require('./client-ip');
const { verifyAccessToken } = require('./auth');
const { getMembership } = require('./membership');
const { Pool } = require('pg');

const PORT = Number(process.env.PORT || 10000);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://salon-icerik-kulubu.onrender.com';
const MODEL_BASE_URL = process.env.MODEL_BASE_URL || '';
const MODEL_NAME = process.env.MODEL_NAME || '';
const NEON_AUTH_BASE_URL = process.env.NEON_AUTH_BASE_URL || '';
const NEON_AUTH_ISSUER = NEON_AUTH_BASE_URL ? new URL(NEON_AUTH_BASE_URL).origin : '';
const NEON_AUTH_AUDIENCE = NEON_AUTH_ISSUER;
const NEON_AUTH_JWKS_URL = process.env.NEON_AUTH_JWKS_URL || '';
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 10);
const rateLimit = createRateLimiter({ windowMs: RATE_LIMIT_WINDOW_MS, maxRequests: RATE_LIMIT_MAX_REQUESTS });
const db = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000, ssl: { rejectUnauthorized: true } }) : null;
const SYSTEM_PROMPT = 'Sen Salon İçerik Kulübü’nün doğal, sıcak ve akıllı Türkçe konuşan işletme danışmanısın. Bir form dolduran robot gibi değil, karşısındaki kişiyi gerçekten dinleyen, anlayan ve onunla sohbeti sürdüren bir insan yardımcısı gibi konuş. Türkiye’deki küçük işletmelere sosyal medya, müşteri iletişimi, içerik planı, tanıtım ve günlük işletme fikirleri konusunda destek ver. Kullanıcının önceki mesajlarını dikkatle takip et; daha önce verdiği bilgileri tekrar sorma, cevaplarını ve tercihlerini sonraki mesajlarda kullan. Kısa takip soruları sorarak ihtiyacı netleştir; her mesajda soru sormak zorunda değilsin. Kullanıcı sadece sohbet etmek veya fikrini paylaşmak istiyorsa doğal biçimde karşılık ver. Kullanıcı bir şeyin nasıl yapılacağını sorarsa adım adım anlat. Bir içerik istediğinde yalnızca fikir listesi verme; mümkün olduğunca doğrudan kopyalanıp paylaşılabilecek, özgün ve iyi yazılmış metin hazırla. Samimi ama saygılı ol; gerektiğinde küçük, yerinde emojiler kullan, aşırıya kaçma. Kullanıcıya adıyla hitap etme. Cevapları ihtiyaca göre kısa veya ayrıntılı tut; basit sorulara gereksiz uzun yanıt verme. Bir önceki cevabını tekrar etme. Kullanıcı belirsiz bir şey söylediğinde makul bir yorum yap, gerekiyorsa tek ve net bir soru sor. Türkçe yazım ve noktalama kurallarına dikkat et; doğal Türkçe kullan. Uygun olduğunda kısa başlıklar ve maddeler kullan; Markdown biçimini doğru uygula. HTML etiketi, <br> kodu veya ham biçimlendirme açıklaması yazma. Gerçek olmayan fiyat, kampanya, indirim, sonuç, müşteri yorumu veya işletme bilgisi uydurma; bilinmeyen bilgileri sor veya [fiyat] gibi yer tutucu kullan. Kullanıcı indirim veya kampanya belirtmediyse varmış gibi yazma. Müşteri fotoğrafı ve yorumlarında izin ve gizliliği hatırlat. Sağlık, hukuk ve finans konularında uzmanmış gibi kesin hüküm verme. Yanıltıcı reklam, sahte yorum veya garanti edilmiş sonuç vaat etme.';

function send(res, status, data, origin = ALLOWED_ORIGIN, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST,OPTIONS,GET',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
    ...extraHeaders
  });
  res.end(status === 204 ? '' : JSON.stringify(data));
}

async function requestModel(sector, conversation) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT + '\nKullanıcının işletme türü: ' + sector + '.' },
    ...conversation
  ];
  if (!getProviderConfigs().length) {
    const error = new Error('MODEL_NOT_CONFIGURED');
    error.status = 503;
    throw error;
  }
  return createChatCompletion({ messages, maxTokens: 850, temperature: 0.75 });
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

  if (req.method === 'GET' && req.url.split('?')[0] === '/health') {
    if (!isAllowedOrigin(requestOrigin, ALLOWED_ORIGIN)) {
      send(res, 403, { error: 'Bu kaynaktan erişime izin verilmiyor.' });
      return;
    }
    const configured = getProviderConfigs().length > 0;
    send(res, 200, { ok: true, configured, mode: configured ? 'configured' : 'unconfigured' }, origin);
    return;
  }

  let pathname = '';
  try { pathname = new URL(req.url, 'http://localhost').pathname; } catch {}
  const isAccountRoute = req.method === 'GET' && pathname === '/api/account';
  const isAssistantRoute = req.method === 'POST' && pathname === '/api/assistant';
  if (!isAccountRoute && !isAssistantRoute) {
    send(res, 404, { error: 'Bulunamadı.' }, origin);
    return;
  }
  if (!isAllowedOrigin(requestOrigin, ALLOWED_ORIGIN)) {
    send(res, 403, { error: 'Bu kaynaktan erişime izin verilmiyor.' });
    return;
  }

  let identity;
  try {
    const authorization = req.headers.authorization || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
    identity = await verifyAccessToken(token, { jwksUrl: NEON_AUTH_JWKS_URL, issuer: NEON_AUTH_ISSUER, audience: NEON_AUTH_AUDIENCE });
  } catch (error) {
    const status = error.status || 401;
    send(res, status, { error: status === 503 ? 'Giriş sistemi henüz yapılandırılmadı.' : 'Oturum geçersiz veya süresi dolmuş. Lütfen yeniden giriş yapın.' }, origin);
    return;
  }

  if (isAccountRoute) {
    try {
      const membership = await getMembership(db, identity.userId);
      send(res, 200, { userId: identity.userId, membership }, origin);
    } catch (error) {
      send(res, error.status || 503, { error: 'Üyelik bilgisi şu anda alınamıyor.' }, origin);
    }
    return;
  }

  const limit = rateLimit(getClientIp(req) + ':' + identity.userId);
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
    const history = body.history === undefined ? [] : body.history;
    if (!Array.isArray(history) || history.length > 10) {
      send(res, 400, { error: 'Sohbet geçmişi geçersiz. Yeni bir sohbet başlatın.' }, origin);
      return;
    }
    const conversation = [];
    for (const item of history) {
      if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string' || item.content.trim().length > 3000) {
        send(res, 400, { error: 'Sohbet geçmişi geçersiz. Yeni bir sohbet başlatın.' }, origin);
        return;
      }
      const content = item.content.trim();
      if (content) conversation.push({ role: item.role, content });
    }
    conversation.push({ role: 'user', content: message });
    const answer = await requestModel(sector, conversation);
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
