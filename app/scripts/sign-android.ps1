# APK'yi "Mirac Koca (MiracOS)" anahtariyla imzalar. Eski anahtar ve gecis belgesi de
# kullanilir; boylece eski imzayla kurulu uygulamanin ustune kurulur.
param(
    [Parameter(Mandatory = $true)][string]$Apk,
    [Parameter(Mandatory = $true)][string]$Out,
    [string]$Folder = (Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) "anahtar")
)
$ErrorActionPreference = "Stop"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$apksigner = Join-Path $env:LOCALAPPDATA "Android\Sdk\build-tools\36.0.0\apksigner.bat"

$old = Join-Path $Folder "mirtv.keystore"
$new = Join-Path $Folder "miracos.keystore"
$pass = Join-Path $Folder "miracos.parola"
$lineage = Join-Path $Folder "miracos.lineage"
foreach ($file in $old, $new, $pass, $lineage) {
    if (-not (Test-Path $file)) { throw "Imza dosyasi yok: $file (once scripts\anahtar-olustur.ps1 calistir)" }
}

& $apksigner sign `
    --ks $old --ks-key-alias debug --ks-pass pass:android --key-pass pass:android `
    --next-signer --ks $new --ks-key-alias miracos --ks-pass "file:$pass" `
    --lineage $lineage --rotation-min-sdk-version 28 --out $Out $Apk
if ($LASTEXITCODE -ne 0) { throw "imzalama basarisiz" }
Remove-Item "$Out.idsig" -ErrorAction SilentlyContinue
