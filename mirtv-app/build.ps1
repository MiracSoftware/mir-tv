$ErrorActionPreference = "Stop"
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$bt = "$sdk\build-tools\36.0.0"
$jar = "$sdk\platforms\android-36\android.jar"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$root = $PSScriptRoot
$out = "$root\build"

function Assert-Ok($step) { if ($LASTEXITCODE -ne 0) { throw "$step basarisiz ($LASTEXITCODE)" } }

if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Force "$out\classes" | Out-Null

& "$bt\aapt2.exe" compile --dir "$root\res" -o "$out\res.zip"
Assert-Ok "aapt2 compile"
& "$bt\aapt2.exe" link -I $jar --manifest "$root\AndroidManifest.xml" "$out\res.zip" -o "$out\unsigned.apk"
Assert-Ok "aapt2 link"

$sources = (Get-ChildItem -Recurse "$root\src" -Filter *.java).FullName
& "$env:JAVA_HOME\bin\javac.exe" -encoding UTF-8 --release 17 -classpath $jar -d "$out\classes" $sources
Assert-Ok "javac"

$classes = (Get-ChildItem -Recurse "$out\classes" -Filter *.class).FullName
& "$bt\d8.bat" --min-api 35 --lib $jar --output $out $classes
Assert-Ok "d8"

Push-Location $out
& "$bt\aapt.exe" add unsigned.apk classes.dex | Out-Null
Pop-Location
Assert-Ok "aapt add"

& "$bt\zipalign.exe" -f 4 "$out\unsigned.apk" "$out\aligned.apk"
Assert-Ok "zipalign"

# Yalnizca deneme surumu imzalamak icin yerel anahtar.
$key = "$root\debug.keystore"
if (-not (Test-Path $key)) {
    & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $key -storepass android -keypass android -alias debug -keyalg RSA -validity 10000 -dname "CN=Debug"
    Assert-Ok "keytool"
}
& "$bt\apksigner.bat" sign --ks $key --ks-pass pass:android --out "$out\mir-tv.apk" "$out\aligned.apk"
Assert-Ok "apksigner"
"OK: $out\mir-tv.apk"
