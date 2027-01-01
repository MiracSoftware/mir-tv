# Android release APK'sini derler ve yerel imza anahtariyla imzalar.
# Yol adindaki bosluk yerel (C++) derlemeyi bozdugu icin kaynaklar bosluksuz bir klasore kopyalanir.
$ErrorActionPreference = "Stop"
$app = Split-Path $PSScriptRoot -Parent
$root = Split-Path $app -Parent
$work = Join-Path $env:USERPROFILE "mtv"
$sdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$env:ANDROID_HOME = $sdk
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:CI = "1"

$keystore = Join-Path $root "anahtar\mirtv.keystore"
if (-not (Test-Path $keystore)) { throw "Imza anahtari yok: $keystore" }

robocopy $app $work /MIR /XD node_modules android ios dist .expo /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "kopyalama basarisiz ($LASTEXITCODE)" }

Push-Location $work
try {
    # Kurulum ciktilari stderr'e de yazdigi icin hata denetimi cikis koduyla yapilir.
    $ErrorActionPreference = "Continue"
    npm ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "npm ci basarisiz" }
    npx expo prebuild --platform android --clean --no-install
    if ($LASTEXITCODE -ne 0) { throw "prebuild basarisiz" }
    Set-Location android
    .\gradlew.bat assembleRelease --console=plain -PreactNativeArchitectures=arm64-v8a
    if ($LASTEXITCODE -ne 0) { throw "gradle basarisiz" }
} finally {
    Pop-Location
    $ErrorActionPreference = "Stop"
}

$version = (Get-Content (Join-Path $app "app.json") -Raw | ConvertFrom-Json).expo.version
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null
$out = Join-Path $dist "mir-tv-$version.apk"
$tools = Join-Path $sdk "build-tools\36.0.0"
& "$tools\apksigner.bat" sign --ks $keystore --ks-pass pass:android --key-pass pass:android `
    --ks-key-alias debug --out $out (Join-Path $work "android\app\build\outputs\apk\release\app-release.apk")
if ($LASTEXITCODE -ne 0) { throw "imzalama basarisiz" }
Remove-Item "$out.idsig" -ErrorAction SilentlyContinue
"OK: $out"
