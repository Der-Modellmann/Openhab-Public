$ErrorActionPreference = "Stop"

$imageUrl = "https://wetterstationen.wetter-sauerland.de/webcamexampletown/cam_current.jpg"
$targetFile = "O:\html\webcam-exampleregion-priority.jpg"
$metaFile = "O:\html\webcam-exampleregion-priority.txt"
$tempFile = "O:\html\webcam-exampleregion-priority.tmp"

$targetDir = Split-Path -Parent $targetFile
if (-not (Test-Path -LiteralPath $targetDir)) {
    New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
}

$headResponse = Invoke-WebRequest -Uri $imageUrl -Method Head -UseBasicParsing -TimeoutSec 30
Invoke-WebRequest -Uri $imageUrl -OutFile $tempFile -UseBasicParsing -TimeoutSec 30 | Out-Null
$lastModified = ""
if ($headResponse.Headers["Last-Modified"]) {
    try {
        $lastModified = [DateTime]::Parse($headResponse.Headers["Last-Modified"]).ToUniversalTime().ToString("yyyy-MM-dd HH:mm:ss 'UTC'")
    } catch {
        $lastModified = [string]$headResponse.Headers["Last-Modified"]
    }
}

Move-Item -LiteralPath $tempFile -Destination $targetFile -Force

$metaContent = @(
    "active_source=ExampleTown"
    "reason=Direktquelle wetter-exampleregion.de"
    "source_url=$imageUrl"
    "source_last_modified=$lastModified"
    "updated_at=$([DateTime]::UtcNow.ToString(""yyyy-MM-dd HH:mm:ss 'UTC'""))"
) -join "`n"

Set-Content -LiteralPath $metaFile -Value $metaContent -Encoding UTF8

Write-Output "webcam_refreshed"
Write-Output "target=$targetFile"
Write-Output "updated_at=$([DateTime]::Now.ToString('yyyy-MM-dd HH:mm:ss'))"
