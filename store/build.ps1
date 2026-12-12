# Builds the store package and screenshot into dist\
#   dist\tab-url-copier-<version>.zip   upload to Edge Add-ons and the Chrome Web Store
#   dist\tab-url-copier-firefox-<version>.zip   upload to addons.mozilla.org
#   dist\screenshot-1280x800.png        store listing screenshot
# Usage: pwsh -File store\build.ps1  (or: powershell -File store\build.ps1)

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null

$manifest = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
$version = $manifest.version

# ---------- Tests (a failing test stops the build) ----------

if (Get-Command node -ErrorAction SilentlyContinue) {
  Push-Location $root
  try {
    node --test
    if ($LASTEXITCODE -ne 0) { throw "Tests failed; nothing was built." }
  } finally { Pop-Location }
} else {
  Write-Warning "Node.js not found: skipping tests."
}

# ---------- Zip (only files the extension needs at runtime) ----------

$files = @(
  "manifest.json", "background.js", "popup.html", "popup.js",
  "clipboard.html", "clipboard.js", "help.html", "help.js", "links.js",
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

# ---------- Firefox zip (same code, Firefox manifest) ----------
# Firefox runs the background as scripts rather than a service worker, has no
# offscreen API (it writes the clipboard directly), and needs an add-on id and a
# data-collection declaration. 140 is the first version with both the tabGroups
# API (139) and data_collection_permissions, and is an ESR release.

$ff = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
$ff.PSObject.Properties.Remove("minimum_chrome_version")
$ff.permissions = @($ff.permissions | Where-Object { $_ -ne "offscreen" })
$ff.background = [ordered]@{ scripts = @("links.js", "background.js") }
$ff | Add-Member -NotePropertyName browser_specific_settings -NotePropertyValue ([ordered]@{
  gecko = [ordered]@{
    id = "group-tab-url-copier@snowdej"
    strict_min_version = "140.0"
    data_collection_permissions = [ordered]@{ required = @("none") }
  }
})
$ffManifest = $ff | ConvertTo-Json -Depth 10

$ffZipPath = Join-Path $dist "tab-url-copier-firefox-$version.zip"
if (Test-Path $ffZipPath) { Remove-Item $ffZipPath }
$zip = [System.IO.Compression.ZipFile]::Open($ffZipPath, "Create")
try {
  $entry = $zip.CreateEntry("manifest.json", "Optimal")
  $writer = New-Object System.IO.StreamWriter($entry.Open(), (New-Object System.Text.UTF8Encoding $false))
  try { $writer.Write($ffManifest) } finally { $writer.Dispose() }
  # The offscreen clipboard page is Edge/Chrome only.
  foreach ($f in $files | Where-Object { $_ -notin @("manifest.json", "clipboard.html", "clipboard.js") }) {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root $f), $f, "Optimal") | Out-Null
  }
} finally { $zip.Dispose() }
Write-Host "Firefox:    $ffZipPath"

# ---------- Screenshot (real popup, stubbed browser APIs) ----------

$popupHtml = Get-Content (Join-Path $root "popup.html") -Raw
$popupJs   = Get-Content (Join-Path $root "popup.js") -Raw
$linksJs   = Get-Content (Join-Path $root "links.js") -Raw
$stubJs    = Get-Content (Join-Path $PSScriptRoot "popup-stub.js") -Raw

$demoState = @'
document.getElementById("url-list").value =
  "https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons\nhttps://developer.chrome.com/docs/extensions\nhttps://learn.microsoft.com/microsoft-edge/extensions";
document.getElementById("url-list").blur();
document.getElementById("url-list").style.minHeight = "72px";
document.getElementById("make-group").checked = true;
document.getElementById("group-name").disabled = false;
document.getElementById("group-name").value = "Extension docs";
// After the (stubbed) saved settings load: show the copy options with titles on.
setTimeout(() => {
  document.getElementById("options").open = true;
  document.getElementById("title-style").value = "markdown";
  document.getElementById("titles").click();
  document.getElementById("status").textContent = "Copied 3 URLs with titles.";
}, 50);
'@

$popupDoc = $popupHtml.
  Replace('<script src="links.js"></script>', "<script>$linksJs</script>").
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
if (-not $browser) { throw "Edge or Chrome is needed to render the store images." }

function Render-Page($page, $width, $height, $outName) {
  $png = Join-Path $dist $outName
  if (Test-Path $png) { Remove-Item $png }
  # A fresh profile each run; a reused one can restore an older, smaller window.
  $profileDir = Join-Path ([System.IO.Path]::GetTempPath()) "tab-url-copier-shot-$([guid]::NewGuid())"
  # Light mode, whatever the system uses, so the popup matches the light browser mock-up.
  & $browser --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
    --blink-settings=preferredColorScheme=1 `
    --user-data-dir="$profileDir" --window-size="$width,$height" --virtual-time-budget=2000 `
    --screenshot="$png" ([System.Uri]$page).AbsoluteUri 2>$null | Out-Null
  Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue
  if (-not (Test-Path $png)) { throw "$outName was not created." }
  Write-Host ("{0,-12}{1}" -f "Image:", $png)
}

Render-Page $pagePath 1280 800 "screenshot-1280x800.png"
Remove-Item $pagePath
Render-Page (Join-Path $PSScriptRoot "tile-small.html") 440 280 "tile-small-440x280.png"
Render-Page (Join-Path $PSScriptRoot "tile-large.html") 1400 560 "tile-large-1400x560.png"
# Store icon: Chrome wants 96x96 artwork centred in 128x128 with transparent
# padding. The extension's own icon fills the whole square, so scale it down.
Add-Type -AssemblyName System.Drawing
$logoPath = Join-Path $dist "logo-128x128.png"
$source = [System.Drawing.Image]::FromFile((Join-Path $root "icons/icon128.png"))
$canvas = New-Object System.Drawing.Bitmap 128, 128
$g = [System.Drawing.Graphics]::FromImage($canvas)
try {
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.DrawImage($source, 16, 16, 96, 96)
  $canvas.Save($logoPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally { $g.Dispose(); $canvas.Dispose(); $source.Dispose() }
Write-Host ("{0,-12}{1}" -f "Store icon:", $logoPath)
