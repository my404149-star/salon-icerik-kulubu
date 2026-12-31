# Salon AI — Ölçeklenebilir Mimari ve Uygulama Planı

## Amaç
Salon AI; Salon İçerik Kulübü üyelerine Türkçe, sektör bağlamını anlayan, sohbet geçmişini kontrollü biçimde kullanabilen ve içerik/işletme desteği sunan bir yapay zekâ asistanı olacaktır. Sistem telefon üzerinde model çalıştırmayacak; çıkarım sunucu tarafında yapılacaktır.

## Değiştirilmeyecek güvenlik sınırları
- Ana site ve mevcut üretim backend'i bu çalışma dalında değiştirilmez.
- Mevcut main dalına otomatik birleştirme yapılmaz.
- Açık onay olmadan ücretli servis, GPU, API kredisi veya abonelik açılmaz.
- API anahtarları ve veritabanı parolaları Git deposuna yazılmaz.
- Model sağlayıcısı, model lisansı, donanım gereksinimi ve gerçek maliyet doğrulanmadan üretim seçimi yapılmaz.
- Gerçek model yanıtı üretmeyen bir demo/kural motoru, LLM olarak tanıtılmaz.

## Hedef mimari
1. **Web istemcisi:** Mevcut web sitesi ve mobil tarayıcı üzerinden erişim. İstemci yalnızca mesaj, sektör, oturum ve gerekli bağlamı gönderir. Model dosyaları telefona indirilmez.
2. **Salon AI API katmanı:** Node.js API; kimlik doğrulama, istek doğrulama, hız sınırı, kota ve gözlemlenebilirlik. İstemci ile model sunucusu arasında tek arayüz. İstek/yanıt şeması sürümlenir.
3. **Model adaptörü:** Lisansı ve Türkçe performansı doğrulanmış açık ağırlıklı instruct model. Donanıma göre vLLM veya llama.cpp gibi sunucu tarafı inference. OpenAI-uyumlu adaptör ile sağlayıcıdan bağımsız bağlantı. Model; lisans, VRAM/RAM, bağlam, Türkçe kalite, gecikme ve maliyet testlerinden sonra seçilir.
4. **Bilgi ve hafıza katmanı:** İşletme sektörü, kullanıcının açıkça kaydettiği tercihler ve konuşma özeti ayrı tutulur. Kullanıcı verileri birbirine karıştırılmaz. Saklama, silme ve dışa aktarma kuralları tanımlanır.
5. **İşletme araçları:** Sosyal medya metni, kampanya fikri, içerik takvimi, müşteri mesajı ve sektör bazlı öneriler. Araçlar modelden ayrı modüller olur. Sahte yorum, garanti edilmiş kazanç veya doğrulanmamış işletme bilgisi üretilmez.

## Ölçek büyütme yaklaşımı
Bu aşamalar kapasite garantisi değildir; her aşama yük testiyle doğrulanır.
- **Aşama A — Geliştirme:** test sağlayıcısı ile API sözleşmesi, güvenlik ve testler. Kullanıcı trafiğine açılmaz.
- **Aşama B — Kapalı pilot:** küçük test grubu; gecikme, hata oranı, eşzamanlı istek ve kaynak tüketimi ölçülür.
- **Aşama C — İlk büyüme:** ölçümlere göre RAM/CPU, kuyruk ve inference kapasitesi artırılır.
- **Aşama D — GPU ve çoklu sunucu:** yeterli kullanım ve onaylanmış bütçe oluştuğunda GPU inference, yük dengeleme ve yatay ölçekleme.
- **Aşama E — İleri seviye:** retrieval/RAG, kontrollü ince ayar, değerlendirme setleri, otomatik kapasite yönetimi ve felaket kurtarma.

## Ölçülecek metrikler
- Günlük/haftalık aktif kullanıcı ve eşzamanlı istek sayısı
- p50/p95 yanıt süresi
- İstek başına giriş/çıkış token miktarı
- CPU, RAM, GPU/VRAM kullanımı
- Hata, zaman aşımı ve kuyruk uzunluğu
- Kullanıcı başına tahmini altyapı maliyeti

## Güvenlik ve kalite kontrol listesi
- Kimlik doğrulama ve kullanıcı bazlı erişim kontrolü
- İstek boyutu ve hız sınırı
- Zaman aşımı ve kontrollü yeniden deneme
- Gizli bilgilerin loglara yazılmaması
- Prompt injection ve veri sızıntısı testleri
- Türkçe değerlendirme soruları ve sektör bazlı kalite testleri
- Sağlayıcı kesintisinde açık ve dürüst hata mesajı
- Yedekleme ve geri yükleme denemesi

## İlk uygulama sırası
1. Bu mimariyi ana daldan ayrı tut.
2. Mevcut API'nin istek/yanıt sözleşmesini ve güvenlik açıklarını test et.
3. Model adaptörünü sağlayıcıdan bağımsız tasarla.
4. Açık ağırlıklı model adaylarını resmi lisans ve donanım belgeleriyle karşılaştır.
5. Test ortamında gerçek inference doğrula; Türkçe kalite ve yük testi yap.
6. Testler başarılıysa ayrı bir dağıtım planı hazırla.
7. Üretime geçişi, maliyet ve kullanıcı onayı olmadan yapma.

## Tamamlanma tanımı
Bu belge tek başına çalışan yapay zekâ değildir. İlk kilometre taşı; API sözleşmesi, testler ve model adaptörünün güvenli biçimde hazırlanmasıdır. Gerçek açık ağırlıklı modelin sunucuda başarıyla yanıt verdiği, yük testlerinin geçtiği ve dağıtımın doğrulandığı gösterilmeden Salon AI hazır denmeyecektir.