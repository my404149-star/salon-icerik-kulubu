# Salon AI — İlk Açık Model Adayı Değerlendirmesi

## Aday
- Model: `Qwen/Qwen3-4B-Instruct-2507`
- Kaynak: https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507
- Model kartında belirtilen lisans: Apache-2.0
- Parametre sayısı: 4.0B
- Yerel bağlam kapasitesi: 262,144 token
- Model kartı; talimat takibi, çok dilli yetenekler, akıl yürütme ve araç kullanımında iyileştirmeler bildirmektedir.

## Neden ilk aday?
- Küçük/orta ölçekli açık ağırlıklı model sınıfında başlangıç için incelenebilir.
- Türkçe dahil çok dilli kullanım hedefiyle uyumludur; ancak Türkçe gerçek kalite testleri yapılmadan yeterli kabul edilmez.
- OpenAI uyumlu sunucu arayüzleriyle çalıştırılabilir; uygulamamızdaki sağlayıcı adaptörü bu tür bir uç noktaya bağlanabilecek şekilde tasarlanmıştır.

## Henüz doğrulanmayanlar
- Gerçek sunucuda gerekli RAM/VRAM ve kuantizasyon ayarları
- Salon AI sektör görevlerinde Türkçe kalite
- Eşzamanlı kullanıcı kapasitesi ve yanıt gecikmesi
- Seçilen sunucuda toplam aylık maliyet
- Üretim yükünde kararlılık

## Test planı
1. Model kartı ve lisans koşullarını dağıtım öncesinde tekrar kontrol et.
2. Önce kuantize edilmiş bir varyantın donanım gereksinimini belirle; model ağırlığı boyutu tek başına toplam RAM/VRAM ihtiyacı değildir.
3. Türkçe test kümesi hazırla: güzellik salonu, erkek berberi, kuaför, SPA, kafe/restoran, fitness ve genel küçük işletme.
4. Her sektörde içerik yazımı, kampanya, müşteri mesajı, içerik takvimi, belirsiz bilgiye temkinli yaklaşma ve zararlı/yanıltıcı istekleri reddetme testleri yap.
5. p50/p95 gecikme, hata oranı, token hızı ve bellek tüketimini ölç.
6. Sonuçlar yeterli değilse daha küçük/büyük alternatifleri aynı test setiyle karşılaştır.

## Karar
Qwen3-4B-Instruct-2507 ilk test adayıdır; nihai üretim modeli olarak henüz onaylanmamıştır. Ücretsiz/deneme servislerinin kotaları ve Render'ın mevcut ücretsiz web servisi, GPU inference için yeterli varsayılmayacaktır. Gerçek model çalıştırma ortamı belirlenmeden üretim bağlantısı kurulmayacaktır.