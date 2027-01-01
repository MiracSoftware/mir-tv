# Ortak Android imza anahtarini bir kez olusturur: "Mirac Koca (MiracOS)" (c cedilla ile).
# Parolayi sen belirlersin; anahtar\miracos.parola dosyasina yazilir. anahtar\ git'e gitmez.
# Eski anahtardan yenisine gecis belgesi (lineage) de uretilir; boylece kurulu uygulama silinmez.
param(
    [string]$Folder = (Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) "anahtar")
)
$ErrorActionPreference = "Stop"
$keytool = "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$apksigner = Join-Path $env:LOCALAPPDATA "Android\Sdk\build-tools\36.0.0\apksigner.bat"

$old = Join-Path $Folder "mirtv.keystore"
$new = Join-Path $Folder "miracos.keystore"
$pass = Join-Path $Folder "miracos.parola"
$lineage = Join-Path $Folder "miracos.lineage"
if (-not (Test-Path $old)) { throw "Eski anahtar yok: $old" }
if (Test-Path $lineage) { "Anahtar zaten hazir: $new"; return }

if (-not (Test-Path $pass)) {
    if (Test-Path $new) { throw "Anahtar var ama parola dosyasi yok: $pass" }
    while ($true) {
        $first = Read-Host "Yeni anahtar parolasi (en az 8 karakter, Turkce harfsiz)" -AsSecureString
        $second = Read-Host "Ayni parolayi tekrar yaz" -AsSecureString
        $a = (New-Object Net.NetworkCredential "", $first).Password
        $b = (New-Object Net.NetworkCredential "", $second).Password
        if ($a -cne $b) { "Parolalar ayni degil."; continue }
        if ($a -notmatch '^[\x21-\x7E]{8,}$') { "Parola kurala uymuyor."; continue }
        break
    }
    [IO.File]::WriteAllText($pass, $a)
}

if (-not (Test-Path $new)) {
    $name = "Mira" + [char]0x00E7 + " Koca (MiracOS)"
    $env:MTV_PASS = [IO.File]::ReadAllText($pass).Trim()
    try {
        # keytool bilgi satirlarini stderr'e yazar; denetim cikis koduyla.
        $ErrorActionPreference = "Continue"
        & $keytool -genkeypair -keystore $new -storetype PKCS12 -alias miracos -keyalg RSA -keysize 4096 `
            -validity 10000 -dname "CN=$name, O=MiracOS" "-storepass:env" MTV_PASS "-keypass:env" MTV_PASS
        if ($LASTEXITCODE -ne 0) { throw "anahtar olusturulamadi" }
    } finally {
        $ErrorActionPreference = "Stop"
        Remove-Item Env:MTV_PASS
    }
}

& $apksigner rotate --out $lineage `
    --old-signer --ks $old --ks-key-alias debug --ks-pass pass:android --key-pass pass:android `
    --new-signer --ks $new --ks-key-alias miracos --ks-pass "file:$pass"
if ($LASTEXITCODE -ne 0) { throw "gecis belgesi olusturulamadi" }

"TAMAM. anahtar klasorunun tamamini guvenli bir yere yedekle: $Folder"
