param([string]$List)
# archive.org'da aday filmleri arar: her sorgu icin en cok indirilen 3 kayit ve mp4 dosyalari.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = "SilentlyContinue"
[Console]::OutputEncoding = [Text.Encoding]::UTF8
foreach ($q in $List -split ";") {
    "=== $q"
    $u = "https://archive.org/advancedsearch.php?q=" + [uri]::EscapeDataString("($q) AND mediatype:movies") + "&fl[]=identifier&fl[]=licenseurl&sort[]=downloads+desc&rows=3&output=json"
    try { $docs = (Invoke-RestMethod $u -TimeoutSec 30).response.docs } catch { "  arama hatasi"; continue }
    foreach ($doc in $docs) {
        try { $files = (Invoke-RestMethod "https://archive.org/metadata/$($doc.identifier)" -TimeoutSec 30).files } catch { continue }
        $mp4 = $files | Where-Object { $_.name -like "*.mp4" -and $_.width } |
            ForEach-Object { "{0}x{1}/{2}MB/{3}dk" -f $_.width, $_.height, [math]::Round([double]$_.size / 1MB), [math]::Round([double]$_.length / 60) } |
            Select-Object -Unique -First 4
        "  $($doc.identifier) | $($doc.licenseurl -replace 'https?://creativecommons.org/','') | $($mp4 -join ', ')"
    }
}
