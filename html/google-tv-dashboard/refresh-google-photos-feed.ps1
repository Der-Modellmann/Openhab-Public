param(
  [string]$AlbumUrl = "https://photos.app.goo.gl/8aKgFmiVwnTgAB4ZA",
  [string]$OutputPath = "O:\html\google-tv-dashboard\google-photos-feed.json",
  [int]$MaxScrollRounds = 420,
  [int]$StableRounds = 45,
  [int]$WaitMs = 220,
  [switch]$VisibleBrowser
)

$scriptPath = "O:\html\google-tv-dashboard\refresh-google-photos-feed.mjs"
$headlessValue = if ($VisibleBrowser.IsPresent) { "false" } else { "true" }

node $scriptPath `
  --album-url="$AlbumUrl" `
  --output="$OutputPath" `
  --max-scroll-rounds="$MaxScrollRounds" `
  --stable-rounds="$StableRounds" `
  --wait-ms="$WaitMs" `
  --headless="$headlessValue"

if ($LASTEXITCODE -ne 0) {
  throw "Foto-Feed konnte nicht ueber den Browser aktualisiert werden."
}
