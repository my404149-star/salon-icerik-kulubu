const http = require("node:http");

const PORT = Number(process.env.PORT || 10000);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://salon-icerik-kulubu.onrender.com";
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 12;
const requests = new Map();

const sectors = {
  "güzellik salonu": { service: "bakım hizmetleriniz", tone: "zarif, güven veren ve sade", audience: "bakımına özen gösteren müşteriler", cta: "Size uygun hizmeti birlikte belirlemek için bize ulaşın." },
  "erkek berberi": { service: "saç ve sakal bakım hizmetleriniz", tone: "net, modern ve karakterli", audience: "kişisel tarzına önem veren müşteriler", cta: "Tarzınıza uygun randevu için bize ulaşın." },
  "kadın kuaförü": { service: "saç kesimi, renklendirme ve bakım hizmetleriniz", tone: "modern, zarif ve samimi", audience: "saç stilini yenilemek isteyen müşteriler", cta: "Saçınıza uygun uygulamayı konuşmak için randevu alın." },
  "kafe ve restoran": { service: "menünüz ve mekân deneyiminiz", tone: "sıcak, iştah açıcı ve samimi", audience: "yeni lezzetler keşfetmek isteyen misafirler", cta: "Menüyü keşfetmek için sizi bekliyoruz." },
  "spa ve masaj": { service: "SPA ve bakım uygulamalarınız", tone: "sakin, özenli ve davetkâr", audience: "kendine zaman ayırmak isteyen misafirler", cta: "Uygun hizmet ve randevu bilgisi için bize ulaşın." },
  "fitness ve spor": { service: "spor ve antrenman olanaklarınız", tone: "enerjik, motive edici ve gerçekçi", audience: "hareketli bir yaşam hedefleyen kişiler", cta: "Salonumuzu tanımak ve bilgi almak için bize ulaşın." },
  "nail stüdyosu": { service: "manikür, nail art ve tırnak bakımınız", tone: "yaratıcı, özenli ve modern", audience: "tırnak tasarımına önem veren müşteriler", cta: "Model ve randevu bilgisi için bize yazın." },
  "gelin ve etkinlik": { service: "özel gün ve organizasyon hizmetleriniz", tone: "zarif, planlı ve güven veren", audience: "özel gününü planlayan kişiler", cta: "Tarih ve hizmet detayları için bizimle iletişime geçin." },
  "diğer işletme": { service: "ürün ve hizmetleriniz", tone: "açık, samimi ve profesyonel", audience: "hizmetinizle ilgilenebilecek müşteriler", cta: "Detaylı bilgi almak için bize ulaşın." }
};

function clean(value, max) {
  return String(value || "").replace(/[<>]/g, "").trim().slice(0, max);
}
function chooseSector(value) {
  const key = clean(value, 80).toLocaleLowerCase("tr-TR");
  return sectors[key] || sectors["diğer işletme"];
}
function makeAnswer(sectorName, message) {
  const s = chooseSector(sectorName);
  const q = message.toLocaleLowerCase("tr-TR");
  const lines = [];
  const add = (...items) => lines.push(...items);

  if (/takvim|hafta|7 gün|30 gün|plan/.test(q)) {
    add("7 GÜNLÜK İÇERİK PLANI",
      "1. Gün – Tanıtım: " + s.service + " hakkında kısa bir bilgilendirme paylaşın.",
      "2. Gün – Sık sorulan soru: Müşterilerinizin en çok sorduğu bir soruyu yanıtlayın.",
      "3. Gün – Hizmet detayı: Bir hizmetin nasıl ilerlediğini, gerçekçi ve açık biçimde anlatın.",
      "4. Gün – Hikâye etkileşimi: “En çok hangi konuda bilgi almak istersiniz?” anketi açın.",
      "5. Gün – İpucu: Müşterilerinizin işine yarayacak küçük bir öneri paylaşın.",
      "6. Gün – Güven: İzinli ve gerçek bir çalışma örneğini, kişisel verileri koruyarak gösterin.",
      "7. Gün – Randevu/ziyaret çağrısı: " + s.cta);
  } else if (/kampanya|indirim|fırsat|promosyon/.test(q)) {
    add("KAMPANYA TASLAĞI",
      "Başlık: Size özel bir tanışma fırsatı",
      "Metin: " + s.service + " hakkında bilgi almak ve size uygun seçeneği öğrenmek için bizimle iletişime geçin. Kampanya koşulları ve geçerlilik tarihi için bize danışabilirsiniz.",
      "Hikâye: “Detayları öğrenmek ister misiniz? Bize mesaj gönderin.”",
      "Not: İndirim oranı, tarih, stok veya uygunluk bilgisi verilmediği için özellikle eklemedim. Yayınlamadan önce gerçek koşulları yazın.");
  } else if (/müşteri|randevu|rezervasyon|mesaj|cevap|şikâyet/.test(q)) {
    add("MÜŞTERİ İLETİŞİMİ TASLAĞI",
      "Merhaba, bizimle iletişime geçtiğiniz için teşekkür ederiz. Size doğru bilgi verebilmemiz için ilgilendiğiniz hizmeti ve uygun olduğunuz gün/saat aralığını paylaşabilir misiniz? Uygunluk ve ücret bilgisini kontrol edip memnuniyetle yardımcı olalım.",
      "Kısa yanıt: “Elbette, yardımcı olalım. Hangi hizmetimiz hakkında bilgi almak istersiniz?”");
  } else if (/bio|biyografi|profil|açıklama/.test(q)) {
    add("INSTAGRAM PROFİL AÇIKLAMASI",
      s.service + " | Özenli hizmet, samimi iletişim",
      "Randevu ve bilgi için DM",
      "📍 [İlçe / Şehir]",
      "Not: Köşeli parantezli alanı kendi işletme bilginizle değiştirin.");
  } else if (/hikâye|story/.test(q)) {
    add("HİKÂYE METNİ",
      "Bugün kendinize veya sevdiklerinize küçük bir zaman ayırın. " + s.service + " hakkında bilgi ve uygunluk için bize mesaj gönderebilirsiniz.",
      "Etkileşim etiketi: “Hangi konuda bilgi almak istersiniz?”");
  } else {
    add("PAYLAŞIM FİKRİ",
      "Başlık: " + s.service + " hakkında merak edilenler",
      "Açıklama: " + s.service + " konusunda doğru seçimi yapmak için ihtiyaçlarınızı ve beklentinizi birlikte değerlendirelim. Hizmet ayrıntıları ve uygunluk bilgisi için bize ulaşabilirsiniz.",
      "Hikâye: “Aklınızdaki soruyu bize sorun; size bilgi verelim.”",
      "Görsel önerisi: İşletmenizin gerçek mekânından veya hizmet sürecinden, paylaşım izni alınmış aydınlık ve net bir fotoğraf kullanın.");
  }

  add("", "TON ÖNERİSİ", "İletişim diliniz " + s.tone + " olsun. Hedef kitle: " + s.audience + ".", "",
    "YAYIN ÖNCESİ KONTROL", "Fiyat, kampanya tarihi, hizmet kapsamı, müsaitlik ve iletişim bilgilerini kendiniz doğrulayın. Gerçek olmayan müşteri yorumu veya sonuç vaadi eklemeyin.",
    "— Salon İçerik Kulübü İşletme Asistanı");
  return lines.join("\n");
}
function send(res, status, data, origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  };
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}
const server = http.createServer((req, res) => {
  const origin = req.headers.origin || ALLOWED_ORIGIN;
  if (req.method === "OPTIONS") { send(res, 204, {}, origin); return; }
  if (req.method === "GET" && req.url === "/health") {
    send(res, 200, { ok: true, configured: true, engine: "local-rules-v1", paidApiRequired: false }, origin);
    return;
  }
  if (req.method !== "POST" || req.url !== "/api/assistant") {
    send(res, 404, { error: "Bulunamadı." }, origin); return;
  }
  if (origin !== ALLOWED_ORIGIN) {
    send(res, 403, { error: "Bu kaynaktan erişime izin verilmiyor." }, ALLOWED_ORIGIN); return;
  }
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const recent = (requests.get(ip) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    send(res, 429, { error: "Kısa sürede çok fazla istek gönderildi. Bir dakika sonra tekrar deneyin." }, origin); return;
  }
  recent.push(now); requests.set(ip, recent);

  let raw = "";
  req.on("data", chunk => {
    raw += chunk;
    if (raw.length > 8000) {
      send(res, 413, { error: "Mesaj çok uzun. Lütfen kısaltıp tekrar deneyin." }, origin);
      req.destroy();
    }
  });
  req.on("end", () => {
    try {
      const body = JSON.parse(raw || "{}");
      const sector = clean(body.sector, 80) || "Diğer işletme";
      const message = clean(body.message, 2000);
      if (message.length < 3) {
        send(res, 400, { error: "Lütfen sorunuzu biraz daha açıklayın." }, origin); return;
      }
      send(res, 200, { answer: makeAnswer(sector, message), engine: "local-rules-v1" }, origin);
    } catch {
      send(res, 400, { error: "Mesaj okunamadı. Lütfen tekrar deneyin." }, origin);
    }
  });
});
server.listen(PORT, "0.0.0.0", () => console.log("Salon local assistant listening on " + PORT));
