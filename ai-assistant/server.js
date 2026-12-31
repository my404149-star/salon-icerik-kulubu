const http = require("node:http");
const PORT = process.env.PORT || 10000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://salon-icerik-kulubu.onrender.com";

const profiles = {
  "güzellik salonu": {
    service: "cilt bakımı ve güzellik uygulamaları", style: "zarif, temiz ve güven veren",
    ideas: ["Hizmet öncesi danışmanın neden önemli olduğunu anlatın.", "Bir bakım uygulamasının aşamalarını sade biçimde tanıtın.", "Sık sorulan bir soruyu kısa ve anlaşılır biçimde yanıtlayın."],
    story: "Bugün sunduğunuz hizmetleri ve müsait randevu saatlerini paylaşın.",
    campaign: "Yeni misafirler için tanışma randevusu duyurusu hazırlayın; kapsamı ve geçerlilik tarihini açıkça belirtin."
  },
  "erkek berberi": {
    service: "saç kesimi, sakal düzenleme ve erkek bakım hizmetleri", style: "siyah, füme ve altın tonlarında net ve karakterli",
    ideas: ["Yüz şekline göre saç kesimi seçerken dikkat edilecekleri anlatın.", "Sakal bakım rutininizden üç pratik öneri paylaşın.", "Salonunuzdaki hijyen ve randevu düzenini tanıtın."],
    story: "Günün boş randevu saatlerini ve sunduğunuz bakım hizmetlerini duyurun.",
    campaign: "Saç kesimi ve sakal düzenleme hizmetlerini birlikte tanıtan bir paket duyurusu hazırlayın; fiyatı işletme bilgisiyle doğrulayın."
  },
  "kadın kuaförü": {
    service: "saç kesimi, renklendirme, şekillendirme ve bakım hizmetleri", style: "modern, zarif ve özenli",
    ideas: ["Mevsime uygun saç modeli ilhamı paylaşın.", "Saç rengi danışmanlığında dikkate aldığınız noktaları anlatın.", "Bakım randevusu öncesi müşterilerin bilmesi gerekenleri açıklayın."],
    story: "Haftanın saç ilhamını ve randevu için iletişim adımını paylaşın.",
    campaign: "Saç bakım hizmetlerinizi tanıtan, kapsamı ve koşulları açık bir kampanya duyurusu hazırlayın."
  },
  "kafe ve restoran": {
    service: "menü, yiyecek, içecek ve mekân deneyimi", style: "sıcak, samimi ve iştah açıcı",
    ideas: ["Günün öne çıkan ürününü malzemeleriyle tanıtın.", "Mekânınızın atmosferini gösteren kısa bir paylaşım hazırlayın.", "Menüden sık sorulan bir ürün veya içerik sorusunu yanıtlayın."],
    story: "Günün menüsünü, çalışma saatlerini ve sipariş veya rezervasyon yolunu paylaşın.",
    campaign: "Bir ürün veya menü eşleşmesini öne çıkarın; fiyat, tarih ve stok bilgisini doğrulamadan yayınlamayın."
  },
  "spa ve masaj": {
    service: "SPA, masaj ve kişisel bakım hizmetleri", style: "sakin, ferah ve seçkin",
    ideas: ["İlk ziyaretin nasıl ilerlediğini adım adım açıklayın.", "Hizmet menünüzü ve seans sürelerini tanıtın.", "Randevu öncesi hazırlık ve iletişim bilgilerini paylaşın."],
    story: "Hizmet seçeneklerini ve uygun randevu saatlerini nazik bir dille duyurun.",
    campaign: "Hizmet kapsamı ve seans süresi net olan bir tanışma paketi duyurusu hazırlayın; sağlık sonucu vaat etmeyin."
  },
  "fitness ve spor": {
    service: "fitness, grup dersleri ve antrenman hizmetleri", style: "dinamik, enerjik ve motive edici",
    ideas: ["Yeni başlayanların ilk ziyaretinde neler yaşayacağını anlatın.", "Grup dersleri programınızı tanıtın.", "Salon ekipmanları ve üyelik seçenekleri hakkında bilgi verin."],
    story: "Bugünkü ders programını ve deneme görüşmesi için iletişim yolunu paylaşın.",
    campaign: "Salon tanıtım görüşmesi veya deneme dersi duyurusu hazırlayın; koşulları açıkça yazın."
  },
  "nail stüdyosu": {
    service: "manikür, nail art ve tırnak bakımı", style: "detaycı, modern ve şık",
    ideas: ["Sezonun renklerinden oluşan bir ilham seçkisi paylaşın.", "Uygulama öncesi tasarım seçiminin nasıl yapıldığını anlatın.", "Hijyen ve randevu sürecinizi açıklayın."],
    story: "Renk seçimi anketi ve haftanın uygun randevu saatlerini paylaşın.",
    campaign: "Manikür ve tasarım seçeneklerini birlikte tanıtan, kapsamı net bir paket duyurusu hazırlayın."
  },
  "gelin ve etkinlik": {
    service: "gelin hazırlığı, organizasyon ve özel gün hizmetleri", style: "zarif, güven veren ve detay odaklı",
    ideas: ["Hazırlık sürecinin planlama adımlarını anlatın.", "Hizmet paketinizin kapsamını açıkça tanıtın.", "Özel gün öncesi müşterilerin sık sorduğu soruları yanıtlayın."],
    story: "Uygun tarihleri ve ön görüşme için iletişim adımını paylaşın.",
    campaign: "Özel gün paketinizin kapsamını, dahil olan hizmetleri ve rezervasyon koşullarını açıklayın."
  }
};

function normalize(value) {
  return String(value || "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function chooseProfile(sector) {
  const s = normalize(sector);
  if (s.includes("berber")) return profiles["erkek berberi"];
  if (s.includes("kuaf")) return profiles["kadın kuaförü"];
  if (s.includes("kafe") || s.includes("restoran")) return profiles["kafe ve restoran"];
  if (s.includes("spa") || s.includes("masaj")) return profiles["spa ve masaj"];
  if (s.includes("fitness") || s.includes("spor")) return profiles["fitness ve spor"];
  if (s.includes("nail") || s.includes("tırnak")) return profiles["nail stüdyosu"];
  if (s.includes("gelin") || s.includes("etkinlik")) return profiles["gelin ve etkinlik"];
  return profiles["güzellik salonu"];
}
function generateAnswer(sector, message) {
  const p = chooseProfile(sector);
  const q = normalize(message);
  const isCampaign = /kampanya|indirim|firsat|promosyon|paket/.test(q);
  const isStory = /hikaye|story|durum/.test(q);
  const isCalendar = /takvim|hafta|7 gun|30 gun|aylik|plan/.test(q);
  const isCustomer = /musteri|randevu|rezervasyon|sikayet|mesaj|cevap/.test(q);
  const lines = [];
  lines.push("İşletmenize uygun öneri");
  lines.push("Görsel dil: " + p.style + ".");
  lines.push("Öne çıkarılabilecek hizmet: " + p.service + ".");
  lines.push("");
  if (isCampaign) {
    lines.push("Kampanya taslağı");
    lines.push("Başlık: Kendinize zaman ayırın, bizi keşfedin.");
    lines.push("Metin: " + p.campaign);
    lines.push("Yayınlamadan önce: hizmet kapsamını, fiyatı, geçerlilik tarihini ve varsa katılım koşullarını ekleyin.");
  } else if (isStory) {
    lines.push("Hazır hikâye metni");
    lines.push("Bugün sizin için buradayız. " + p.story + " Ayrıntılı bilgi ve randevu için bize mesaj gönderebilirsiniz.");
  } else if (isCustomer) {
    lines.push("Müşteriye gönderilebilecek nazik yanıt");
    lines.push("Merhaba, bizimle iletişime geçtiğiniz için teşekkür ederiz. Size en uygun hizmet ve saat konusunda yardımcı olmaktan memnuniyet duyarız. İlgilendiğiniz hizmeti ve uygun olduğunuz günü paylaşabilir misiniz?");
    lines.push("Not: Müsaitlik ve hizmet ayrıntılarını göndermeden önce kontrol edin.");
  } else if (isCalendar) {
    lines.push("7 günlük örnek içerik planı");
    const days = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
    days.forEach((day, i) => lines.push((i + 1) + ". " + day + ": " + p.ideas[i % p.ideas.length]));
    lines.push("Her paylaşımın sonuna işletmenizin gerçek iletişim veya randevu bilgisini ekleyin.");
  } else {
    lines.push("3 paylaşım fikri");
    p.ideas.forEach((idea, i) => lines.push((i + 1) + ". " + idea));
    lines.push("");
    lines.push("Örnek açıklama");
    lines.push("İşletmenizde özenli hizmet ve size uygun seçenekler bir arada. " + p.service + " hakkında bilgi almak ve randevu oluşturmak için bize ulaşabilirsiniz.");
    lines.push("");
    lines.push("Hikâye fikri");
    lines.push(p.story);
  }
  lines.push("");
  lines.push("Küçük öneri: Paylaşımda yalnızca gerçekten sunduğunuz hizmetleri, doğrulanmış fiyatları ve güncel randevu bilgilerini kullanın. Bu taslakları işletmenizin kendi bilgileriyle son kez düzenleyin.");
  return lines.join("\n");
}
function send(res, status, data, origin) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST,OPTIONS,GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  });
  res.end(JSON.stringify(data));
}
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || ALLOWED_ORIGIN;
  if (req.method === "OPTIONS") { send(res, 204, {}, origin); return; }
  if (req.method === "GET" && req.url === "/health") {
    send(res, 200, { ok: true, configured: true, engine: "salon-icerik-kulubu-local-v1" }, origin);
    return;
  }
  if (req.method !== "POST" || req.url !== "/api/assistant") {
    send(res, 404, { error: "Bulunamadı." }, origin); return;
  }
  if (origin !== ALLOWED_ORIGIN) {
    send(res, 403, { error: "Bu kaynaktan erişime izin verilmiyor." }, ALLOWED_ORIGIN); return;
  }
  let raw = "";
  req.on("data", chunk => {
    raw += chunk;
    if (raw.length > 12000) { send(res, 413, { error: "Mesaj çok uzun. Lütfen kısaltıp tekrar deneyin." }, origin); req.destroy(); }
  });
  req.on("end", () => {
    try {
      const body = JSON.parse(raw || "{}");
      const sector = String(body.sector || "Genel işletme").slice(0, 80);
      const message = String(body.message || "").trim().slice(0, 3000);
      if (message.length < 3) { send(res, 400, { error: "Lütfen sorunuzu biraz daha açıklayın." }, origin); return; }
      send(res, 200, { answer: generateAnswer(sector, message), engine: "local" }, origin);
    } catch (error) {
      send(res, 400, { error: "İstek okunamadı. Lütfen sorunuzu yeniden gönderin." }, origin);
    }
  });
});
server.listen(PORT, "0.0.0.0", () => console.log("Salon İçerik Kulübü yerel içerik motoru listening on " + PORT));
