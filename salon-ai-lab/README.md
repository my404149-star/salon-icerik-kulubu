# Salon AI — tarayıcı içi CPU deneyi

Bu klasör ana web sitesinden ayrı bir teknik denemedir.

## Çalışma şekli
- Transformers.js ve ONNX Runtime Web kullanır.
- WebGPU yerine WebAssembly (CPU) seçilmiştir; Android Chrome'da WASM desteği daha geniştir.
- Qwen2.5 0.5B Instruct ONNX modelini Hugging Face ONNX Community deposundan indirir.
- Ücretli API anahtarı veya model sunucusu kullanmaz.

## Kullanım
1. HTTPS sayfasını açın.
2. Wi-Fi ile "Ücretsiz modeli cihazda başlat" düğmesine basın.
3. İlk indirme yüzlerce MB olabilir; cihaz belleğine bağlı olarak yavaş çalışabilir.

## Sınırlar
- CPU üzerinde metin üretimi GPU'dan yavaş olabilir.
- 0.5B modelin yanıt kalitesi büyük bulut modellerinden düşüktür.
- Telefonun RAM'i yetersizse tarayıcı sekmesi kapanabilir veya model hata verebilir.
- Sohbet geçmişi sadece açık sekmede bellekte tutulur.
- Ana site ve mevcut API asistanı değiştirilmemiştir.
- Bu sürüm Android cihazda henüz kullanıcı tarafından tekrar test edilmedi.

## Kaynaklar
- Transformers.js: https://huggingface.co/docs/transformers.js
- ONNX model: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct
- ONNX Runtime Web: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
