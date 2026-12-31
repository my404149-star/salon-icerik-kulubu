# Salon AI — tarayıcı içi model deneyi

Bu klasör, ana web sitesini değiştirmeden geliştirilen ayrı bir teknik denemedir.

## Amaç
- Ücretli model API'si kullanmadan sohbet modeli çalıştırmayı denemek.
- Modeli WebLLM + WebGPU ile destekleyen cihazın tarayıcısında çalıştırmak.
- İlk denemede Qwen2.5 0.5B Instruct modelini kullanmak.

## Kullanım
1. Bu klasörü HTTPS üzerinden yayınlayın.
2. WebGPU destekleyen güncel bir tarayıcı açın.
3. Wi-Fi bağlantısıyla "Ücretsiz modeli cihazda başlat" düğmesine basın.
4. İlk model indirmesi yaklaşık 1 GB olabilir. Sonraki açılışlarda önbellekten yüklenebilir.

## Sınırlar
- Model yalnızca tarayıcı/cihaz destekliyorsa çalışır; Android cihazlarda destek garanti değildir.
- 0.5B model hafiftir ama güçlü bir genel amaçlı asistan kalitesinde değildir. Türkçe yanıt kalitesi ve hız gerçek cihazda ölçülmelidir.
- Bu deney ana sitedeki mevcut asistan bağlantısını değiştirmez.
- Sohbet geçmişi sadece sayfa açıkken bellekte tutulur; sunucuya gönderilmez.
- WebLLM kütüphanesi CDN üzerinden yüklenir; model ağırlıkları Hugging Face üzerindeki MLC deposundan indirilir.
- Bu dosya henüz üretim için onaylanmış değildir.

## Sonraki testler
- Android Chrome WebGPU ve bellek uyumluluğu.
- Modelin ilk yükleme süresi, cevap hızı ve Türkçe cevap kalitesi.
- Desteklenmeyen cihazlar için açık ve anlaşılır yedek deneyim.
- Model lisansı ve dağıtım koşullarının sürüm bazında kontrolü.
