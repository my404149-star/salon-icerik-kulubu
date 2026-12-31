# Salon İçerik Kulübü – Yerel İşletme Asistanı

Bu sürüm OpenAI veya başka bir ücretli model API'sine bağlanmaz. Node.js'in yerleşik modülleriyle çalışan, sektör ve istek türüne göre hazır içerik taslakları oluşturan yerel bir kural motorudur.

## Çalıştırma

```bash
npm start
```

Varsayılan port: `10000` (Render `PORT` değişkenini otomatik sağlar).

## Uç noktalar

- `GET /health`: Servis durumunu ve ücretli API gerektirmediğini bildirir.
- `POST /api/assistant`: `{ "sector": "Erkek berberi", "message": "7 günlük içerik planı hazırla" }` gövdesiyle Türkçe içerik taslağı üretir.

## Maliyet ve sınırlar

- API anahtarı, kredi kartı veya ücretli model gerekmez.
- Uygulama dışarıya model/API isteği göndermez.
- Bu sistem genel amaçlı büyük dil modeli değildir; tanımlı sektörler ve istek kalıpları için kontrollü taslaklar üretir.
- Yeni sektörler ve senaryolar kod içindeki kural/şablon kütüphanesine eklenebilir.
- Ücretsiz barındırma sağlayıcısının uyku, istek ve kaynak limitleri geçerlidir.
- Yanıtlar taslaktır. Fiyat, kampanya, hizmet ve müsaitlik bilgileri işletme tarafından doğrulanmalıdır.
