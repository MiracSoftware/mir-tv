# Mir TV

Yasal olarak ücretsiz filmleri ve telefondaki videoları oynatan, görüntü ayarlı bir oynatıcı.
Android ve iOS için tek React Native (Expo) kod tabanı; denetimler SwiftUI ve Jetpack Compose.

- Doygunluk, kontrast ve parlaklık ayarı
- Kalite ve hız seçimi
- Film indirme
- İzlemeye devam et ve Listem
- TMDB film kataloğu (kendi anahtarınla): fragman ve yasal olarak nerede izlendiği
- GitHub'dan güncelleme (iOS'ta SideStore ile)

İndirmek için [Releases](https://github.com/MiracSoftware/mir-tv/releases) sayfasına bak.

## Yapı

- `app/App.tsx`, `app/src/` — ortak arayüz
- `app/modules/mirtv/` — yerel oynatıcı (Android: Java/Kotlin, iOS: Swift)

## Derleme

- Android (Windows): `powershell -ExecutionPolicy Bypass -File app\scripts\build-android.ps1`
  (imza anahtarları `anahtar\` klasöründedir, repoda yoktur; ilk kez `app\scripts\anahtar-olustur.ps1`)
- iOS: GitHub Actions'ta "iOS" iş akışı

## Yayınlama

`app/app.json` içindeki `version` (ve Android `versionCode`) artırılır. Release etiketleri
`android-vX.Y.Z` ve `ios-vX.Y.Z` biçimindedir; uygulama yeni sürümü bu etiketlerden bulur.

## Filmler

Film kataloğu bilgileri [TMDB](https://www.themoviedb.org)'den, izleme bilgisi JustWatch'tan gelir.
Bu uygulama TMDB API'sini kullanır; TMDB tarafından onaylanmış ya da sertifikalanmış değildir.

Filmler [Internet Archive](https://archive.org) üzerinden gelir. Blender Studio filmleri
© Blender Foundation, [CC BY](https://creativecommons.org/licenses/by/4.0/) lisanslıdır.
