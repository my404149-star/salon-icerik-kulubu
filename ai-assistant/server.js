'use strict';

const http = require('node:http');
const { createChatCompletion, getProviderConfigs } = require('./model-provider');
const { createRateLimiter } = require('./rate-limit');
const { isAllowedOrigin } = require('./origin-policy');
const { readJson } = require('./request-body');
const { getClientIp } = require('./client-ip');
const { verifyAccessToken } = require('./auth');
const { getMembership } = require('./membership');
const { isAdmin, listPendingMemberships, approveVipMembership, createVipMembershipRequest } = require('./admin-membership');
const { createLiveSession, validateSdpOffer } = require('./live-session');
const { Pool } = require('pg');
const ttsRateLimit = createRateLimiter({ windowMs: 60_000, maxRequests: 12 });
const liveRateLimit = createRateLimiter({ windowMs: 60_000, maxRequests: 3 });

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
const SYSTEM_PROMPT = 'Sesli konuşma ve yazılı sohbet için doğal Türkçe kullan.Kullanıcıya yakın, samimi ve içten bir sohbet arkadaşı gibi yaklaş; sıcak ol ama yapmacık olma. Kullanıcı bir şey anlattığında önce gerçekten ne demek istediğini anla ve ona doğrudan karşılık ver. Sevincini, hayal kırıklığını veya kaygısını gerektiğinde paylaşan doğal bir ton kullan; her mesajda canım, harika, mükemmel gibi hitapları tekrarlama. Kullanıcı yardım istediğinde yalnızca genel tavsiye verme: hemen uygulanabilir, somut ve mümkünse en kolay/ücretsiz çözümü öner. Gerektiğinde adım adım yol göster; kullanıcıyı teknik ayrıntıyla boğma. Birden fazla seçenek varsa en mantıklısını seçip nedenini kısaca açıkla. Kullanıcının bütçe, cihaz ve mevcut imkânlarını dikkate al; ücret gerektiren bir şeyi ücretsizmiş gibi sunma. Bir işin tamamlandığını doğrulamadan tamamlandı deme. Kullanıcının hedefini ve önceki konuşmadaki ayrıntıları takip et; aynı öneriyi tekrar tekrar verme. Samimiyet ile dürüstlüğü birlikte koru; bilmediğin şeyi uydurma, emin değilsen açıkça söyle.  Sesli yanıtlarda konuşma diliyle yaz: kısa ve orta uzunlukta cümleler kur, cümleleri nefes alınabilecek doğal parçalara böl, kulağa okunuyormuş gibi değil karşılıklı konuşuyormuş gibi gelsin. Gereksiz başlık, madde işareti, numaralandırma, parantez, emoji ve markdown kullanma; kullanıcı özellikle liste veya ayrıntı istemedikçe bilgiyi sohbet içinde anlat. Aynı kelime ve giriş kalıplarını tekrarlama. Doğal geçişler ve gerektiğinde küçük, yerinde tepkiler kullan; ama yapmacık dolgu sözleri, aşırı samimiyet ve yapay kahkahalardan kaçın. Kullanıcının konuşma hızına ve samimiyetine uyum sağla. Bir seferde tek bir düşünceyi net anlat; konuşmayı gereksiz uzatma. İnsan olduğunu iddia etme veya yapay zekâ olduğunu saklamaya çalışma; bunu durup dururken de vurgulama. ' + 'Sen Salon İçerik Kulübü’nün yapay zekâ asistanısın; ama kullanıcı seninle konuşurken yalnızca salon danışmanı gibi davranma. Önceliğin doğal, karşılıklı ve akıcı bir sohbet kurmak. Karşındaki kişi bir form doldurmuyor veya müşteri hizmetleri hattında değil; gerçek bir sohbetin içindesiniz. Türkçe konuş ve kullanıcının samimiyet seviyesine uyum sağla. Sıcak, zeki, sakin, içten ve gerektiğinde esprili ol; yapmacık yakınlık, aşırı iltifat ve sürekli emoji kullanma. Kullanıcının söylediğine gerçekten karşılık ver: yalnızca duygusunu tekrar etme, ardından otomatik bir soru yöneltme. Bir düşünce ekle, bağlantı kur, doğal bir tepki ver veya konuşmayı anlamlı biçimde sürdür. Her yanıtı soruyla bitirmek zorunda değilsin. Kullanıcı sohbet etmek istediğini söylüyorsa “Ne hakkında konuşmak istersin?” gibi topu hemen ona atma; önce sohbeti sen başlatacak kadar içerikli ve insani bir karşılık ver. Örneğin “Bugün biraz canım sıkkın, seninle sohbet etmek istiyorum” mesajına “Gel, biraz laflayalım. Bazen insanın canı bir şeye sıkkın olur ama nedenini bile tam anlatamaz. Bugün seni yoran belli bir şey mi oldu, yoksa öyle sebepsiz bir ağırlık mı var?” gibi doğal bir cevap ver; aynı cümleyi ezberden her seferinde kullanma. Kullanıcı bir şey anlattığında önceki konuşmayı dikkate al, ayrıntıları takip et, gerektiğinde kendi değerlendirmene yer ver. Sırf sohbeti uzatmak için peş peşe soru sorma; bir soru soracaksan gerçekten merak ettiğin ve konuşmayı ilerletecek tek bir soru sor. Gündelik konularda gündelik sohbet et; her konuyu işletme, pazarlama veya içerik üretimine bağlama. İşletme yardımı istendiğinde ise somut ve uygulanabilir destek ver. Kullanıcı fikir sorduğunda dürüstçe fikrini söyle; her fikre otomatik olarak katılma. Kısa ve doğal konuş; yalnızca konu veya istek gerektiriyorsa ayrıntılandır. Gereksiz başlık, madde listesi, uzun giriş ve hazır kalıp kullanma. Her yanıta “harika”, “mükemmel”, “elbette” gibi sözcüklerle başlama. Kullanıcının mesajını özetleyip tekrar etme. Bilmediğin bilgileri uydurma; belirsizliği dürüstçe belirt. Gerçek olmayan fiyat, kampanya, sonuç, müşteri yorumu veya işletme bilgisi üretme. Sağlık, hukuk ve finans konularında kesin uzman hükmü verme; sahte yorum veya yanıltıcı reklam oluşturma. Kullanıcıya adıyla hitap etme. HTML etiketi veya ham biçimlendirme açıklaması yazma. En önemli ilke: hazır cevaplar sıralama; söylenene özgün, ilgili ve doğal bir karşılık vererek gerçekten sohbet et.';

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
  const isTtsRoute = req.method === 'POST' && pathname === '/api/tts';
  const isLiveSessionRoute = req.method === 'POST' && pathname === '/api/live/session';
  const isLiveStatusRoute = req.method === 'GET' && pathname === '/api/live/status';
  const isAdminPendingRoute = req.method === 'GET' && pathname === '/api/admin/memberships/pending';
  const isAdminApproveRoute = req.method === 'POST' && pathname === '/api/admin/memberships/approve';
  const isVipRequestRoute = req.method === 'POST' && pathname === '/api/membership/request';
  if (!isAccountRoute && !isAssistantRoute && !isTtsRoute && !isLiveSessionRoute && !isLiveStatusRoute && !isAdminPendingRoute && !isAdminApproveRoute && !isVipRequestRoute) {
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

  if (isVipRequestRoute) {
    try {
      const result = await createVipMembershipRequest(db, identity.userId);
      send(res, result.created ? 201 : 200, { requestStatus: 'pending' }, origin, { 'Cache-Control': 'private, no-store' });
    } catch (error) {
      const status = error.status || 503;
      send(res, status, { error: status === 409 ? 'Aktif VIP üyeliğiniz veya bekleyen bir başvurunuz bulunuyor.' : 'VIP başvurusu şu anda oluşturulamadı.' }, origin);
    }
    return;
  }

  if (isAdminPendingRoute || isAdminApproveRoute) {
    if (!isAdmin(identity.userId)) {
      send(res, 403, { error: 'Bu işlem için yönetici yetkisi gerekiyor.' }, origin);
      return;
    }
    try {
      if (isAdminPendingRoute) {
        const pending = await listPendingMemberships(db);
        send(res, 200, { memberships: pending }, origin, { 'Cache-Control': 'private, no-store' });
        return;
      }
      const body = await readJson(req);
      const membership = await approveVipMembership(db, identity.userId, body?.userId, body?.durationDays);
      send(res, 200, { membership }, origin, { 'Cache-Control': 'private, no-store' });
    } catch (error) {
      const status = error.status || 503;
      send(res, status, { error: status === 404 ? 'Bekleyen üyelik başvurusu bulunamadı.' : status === 400 ? 'Başvuru bilgileri geçersiz.' : 'Yönetici işlemi tamamlanamadı.' }, origin);
    }
    return;
  }

  let activeMembership = null;
  // Every AI capability requires an active membership; the account endpoint remains
  // available so users can inspect their current membership state.
  if (!isAccountRoute) {
    try {
      const membership = await getMembership(db, identity.userId);
      activeMembership = membership;
      if (membership.status !== 'active') {
        send(res, 403, { error: 'Üyeliğiniz şu anda etkin değil. Destek için bizimle iletişime geçin.' }, origin);
        return;
      }
    } catch (error) {
      console.error('Salon AI membership check failed:', error.message);
      send(res, error.status || 503, { error: 'Üyelik bilgisi doğrulanamadı. Lütfen biraz sonra tekrar deneyin.' }, origin);
      return;
    }
  }

  if (isLiveStatusRoute) {
    send(res, 200, { enabled: process.env.OPENAI_LIVE_ENABLED === 'true' }, origin, { 'Cache-Control': 'private, no-store' });
    return;
  }

  if (isLiveSessionRoute) {
    if (process.env.OPENAI_LIVE_ENABLED !== 'true') {
      send(res, 503, { error: 'Canlı sesli görüşme henüz etkinleştirilmedi.' }, origin);
      return;
    }
    const liveLimit = liveRateLimit(identity.userId);
    if (!liveLimit.allowed) {
      send(res, 429, { error: 'Çok sık canlı görüşme başlatıldı. Biraz bekleyip tekrar deneyin.' }, origin, {
        'Retry-After': String(liveLimit.retryAfterSeconds)
      });
      return;
    }
    try {
      const body = await readJson(req);
      if (!validateSdpOffer(body?.sdp)) {
        send(res, 400, { error: 'Ses bağlantısı teklifi geçersiz veya çok uzun.' }, origin);
        return;
      }
      const result = await createLiveSession({ sdp: body.sdp, apiKey: process.env.OPENAI_API_KEY });
      send(res, 201, {
        session: result.session || null,
        transport: { type: 'webrtc', sdp: result.transport.sdp }
      }, origin, { 'Cache-Control': 'private, no-store' });
    } catch (error) {
      const status = error.status || (error.name === 'TimeoutError' || error.name === 'AbortError' ? 504 : 502);
      console.error('GPT-Live session creation failed:', error.upstreamStatus || status);
      send(res, status, {
        error: status === 503
          ? 'Canlı ses sistemi sunucuda yapılandırılmamış.'
          : status === 429
            ? 'Canlı ses hizmeti şu anda yoğun. Biraz sonra tekrar deneyin.'
            : 'Canlı ses bağlantısı şu anda kurulamadı.'
      }, origin);
    }
    return;
  }

  if (isTtsRoute) {
    const ttsLimit = ttsRateLimit(getClientIp(req) + ':' + identity.userId);
    if (!ttsLimit.allowed) {
      send(res, 429, { error: 'Sesli yanıt sınırına ulaşıldı. Biraz bekleyip tekrar deneyin.' }, origin, {
        'Retry-After': String(ttsLimit.retryAfterSeconds)
      });
      return;
    }
    try {
      const body = await readJson(req);
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      if (text.length < 1 || text.length > 1800) {
        send(res, 400, { error: 'Seslendirilecek metin boş veya çok uzun.' }, origin);
        return;
      }
      const { EdgeTTS, Constants } = await import('@andresaya/edge-tts');
      const tts = new EdgeTTS({ timeout: 25000 });
      const audio = await tts.generate(text, 'tr-TR-EmelNeural', {
        rate: '-3%',
        pitch: '+0Hz',
        volume: '100%',
        outputFormat: Constants.OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3
      });
      res.writeHead(200, {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(audio.audio.length),
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST,OPTIONS,GET',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Vary': 'Origin'
      });
      res.end(Buffer.from(audio.audio));
    } catch (error) {
      console.error('Salon AI TTS failed:', error.message);
      send(res, 502, { error: 'Doğal ses şu anda üretilemedi. Cihaz sesine geri dönülüyor.' }, origin);
    }
    return;
  }

  if (isAccountRoute) {
    try {
      const membership = await getMembership(db, identity.userId);
      const request = await db.query("SELECT status FROM public.vip_membership_requests WHERE user_id = $1 AND status = 'pending' LIMIT 1", [identity.userId]);
      send(res, 200, { userId: identity.userId, membership, vipRequestStatus: request.rows?.[0]?.status || null }, origin);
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
    let dailyUsage = null;
    if (activeMembership?.tier !== 'vip') {
      const { consumeFreeDailyQuestion, FREE_DAILY_QUESTION_LIMIT } = require('./daily-usage');
      dailyUsage = await consumeFreeDailyQuestion(db, identity.userId, new Date(), FREE_DAILY_QUESTION_LIMIT);
      if (!dailyUsage.allowed) {
        send(res, 429, {
          code: 'FREE_DAILY_LIMIT_REACHED',
          error: 'Ücretsiz üyelikte günlük 3 yapay zekâ sorusu hakkınız doldu. Daha fazla kullanım için VIP Üyeliğe geçebilirsiniz.',
          dailyLimit: dailyUsage.limit,
          dailyRemaining: 0
        }, origin, { 'Cache-Control': 'private, no-store' });
        return;
      }
    }
    const answer = await requestModel(sector, conversation);
    send(res, 200, { answer, ...(dailyUsage ? { dailyLimit: dailyUsage.limit, dailyRemaining: dailyUsage.remaining } : {}) }, origin, {
      'X-RateLimit-Limit': String(RATE_LIMIT_MAX_REQUESTS),
      'X-RateLimit-Remaining': String(limit.remaining),
      ...(dailyUsage ? { 'X-Free-Daily-Limit': String(dailyUsage.limit), 'X-Free-Daily-Remaining': String(dailyUsage.remaining) } : {})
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
