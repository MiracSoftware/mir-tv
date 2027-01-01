# Mir TV

Yasal olarak ücretsiz filmleri ve telefondaki videoları oynatan, görüntü ayarlı bir oynatıcı.
Android ve iOS için tek React Native (Expo) kod tabanı.

- Doygunluk, kontrast ve parlaklık ayarı
- Kalite ve hız seçimi
- Film indirme
- İzlemeye devam et ve Listem
- Uygulama içi güncelleme denetimi

İndirmek için [Releases](https://github.com/MiracSoftware/mir-tv/releases) sayfasına bak.

## Yapı

- `app/App.tsx`, `app/src/` — ortak arayüz
- `app/modules/mirtv/` — yerel oynatıcı (Android: Java/Kotlin, iOS: Swift)

## Derleme

- Android (Windows): `powershell -ExecutionPolicy Bypass -File app\scripts\build-android.ps1`
  (imza anahtarı `anahtar\mirtv.keystore`, repoda yoktur)
- iOS: GitHub Actions'ta "iOS" iş akışı

## Yayınlama

`app/app.json` içindeki `version` (ve Android `versionCode`) artırılır. Release etiketleri
`android-vX.Y.Z` ve `ios-vX.Y.Z` biçimindedir; uygulama yeni sürümü bu etiketlerden bulur.

## Filmler

Filmler [Internet Archive](https://archive.org) üzerinden gelir. Blender Studio filmleri
© Blender Foundation, [CC BY](https://creativecommons.org/licenses/by/4.0/) lisanslıdır.
