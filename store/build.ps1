# Builds the store package and screenshot into dist\
#   dist\tab-url-copier-<version>.zip   upload to Edge Add-ons and the Chrome Web Store
#   dist\screenshot-1280x800.png        store listing screenshot
# Usage: pwsh -File store\build.ps1  (or: powershell -File store\build.ps1)

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null

$manifest = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
$version = $manifest.version

# ---------- Zip (only files the extension needs at runtime) ----------

$files = @(
  "manifest.json", "background.js", "popup.html", "popup.js",
  "clipboard.html", "clipboard.js",
  "icons/icon16.png", "icons/icon32.png", "icons/icon48.png", "icons/icon128.png"
)

Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zipPath = Join-Path $dist "tab-url-copier-$version.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath }
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, "Create")
try {
  foreach ($f in $files) {
    $src = Join-Path $root $f
    if (-not (Test-Path $src)) { throw "Missing file: $f" }
    # Forward slashes in entry names; the stores reject backslash paths.
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $src, $f, "Optimal") | Out-Null
  }
} finally { $zip.Dispose() }
Write-Host "Zip:        $zipPath"

# ---------- Screenshot (real popup, stubbed browser APIs) ----------

$popupHtml = Get-Content (Join-Path $root "popup.html") -Raw
$popupJs   = Get-Content (Join-Path $root "popup.js") -Raw
$stubJs    = Get-Content (Join-Path $PSScriptRoot "popup-stub.js") -Raw

$demoState = @'
document.getElementById("url-list").value =
  "https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons\nhttps://developer.chrome.com/docs/extensions\nhttps://learn.microsoft.com/microsoft-edge/extensions";
document.getElementById("url-list").blur();
document.getElementById("make-group").checked = true;
document.getElementById("group-name").disabled = false;
document.getElementById("group-name").value = "Extension docs";
setTimeout(() => { document.getElementById("status").textContent = "Copied 3 URLs."; }, 50);
'@

$popupDoc = $popupHtml.
  Replace('<script src="popup.js"></script>', "<script>$popupJs</script><script>$demoState</script>").
  Replace('</head>', "<script>$stubJs</script></head>")
$srcdoc = [System.Net.WebUtility]::HtmlEncode($popupDoc)
$iframe = "<iframe class=`"popup`" srcdoc=`"$srcdoc`"></iframe>"

$template = Get-Content (Join-Path $PSScriptRoot "screenshot-template.html") -Raw
$pagePath = Join-Path $dist "screenshot.html"
Set-Content -Path $pagePath -Value ($template.Replace("<!--POPUP-->", $iframe)) -Encoding UTF8

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw "Edge or Chrome is needed to render the screenshot." }

$pngPath = Join-Path $dist "screenshot-1280x800.png"
# A fresh profile each run; a reused one can restore an older, smaller window.
$profileDir = Join-Path ([System.IO.Path]::GetTempPath()) "tab-url-copier-shot-$([guid]::NewGuid())"
$pageUrl = ([System.Uri]$pagePath).AbsoluteUri
& $browser --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
  --user-data-dir="$profileDir" --window-size=1280,800 --virtual-time-budget=2000 `
  --screenshot="$pngPath" $pageUrl 2>$null | Out-Null
if (-not (Test-Path $pngPath)) { throw "Screenshot was not created." }
Remove-Item $pagePath
Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue
Write-Host "Screenshot: $pngPath"
