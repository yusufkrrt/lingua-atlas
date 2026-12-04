# LinguaAtlas — Dinamik Dil Öğrenme Stüdyosu ve AI Sözlük

**Canlı Site:** https://yusufkrrt.github.io/lingua-atlas/

Sıfırdan (A0–C1) kişiselleştirilmiş, yapay zeka destekli dinamik dil pratiği, CEFR seviye belirleme testi ve dil bazlı kişisel sözlük uygulaması.

## Özellikler

- **Dinamik AI Pratik Oturumları:** Çoktan seçmeli, cümle kurma, boşluk doldurma ve AI değerlendirmeli serbest çeviri alıştırmaları.
- **Kişisel Çok Dilli Sözlük (Kelime Defteri):**
  - Dil bazlı filtreleme, arama ve ustalık durumu takibi (`Öğreniliyor` / `Tekrar Et` / `Öğrenildi`).
  - İster anlamıyla ister sade şekilde hızlı kelime ekleme.
  - **AI ile Detaylandır:** Tek tıkla Türkçe anlam, telaffuz / okunuş kılavuzu, cümle içi kullanım örneği ve tahmini CEFR seviyesi (`gemini-2.5-flash-lite`).
  - Sesli telaffuz dinleme ve satır içi düzenleme.
- **CEFR Seviye Belirleme Testi:** A0'dan C1'e kademeli 6 soruluk dinamik ölçme.
- **Yerel ve Bulut Senkronizasyonu:** Misafir yerel modu (`localStorage`) ve isteğe bağlı Google hesabı ile Firebase Firestore senkronizasyonu.

## Yerelde Çalıştırma

**Gereksinimler:** Node.js 20+

```bash
npm install
npm run dev
```

İsteğe bağlı olarak `.env.local` dosyasına `NEXT_PUBLIC_GEMINI_API_KEY=...` ekleyebilir veya uygulama içindeki **AI Anahtarı** penceresinden kendi anahtarınızı girebilirsiniz.
