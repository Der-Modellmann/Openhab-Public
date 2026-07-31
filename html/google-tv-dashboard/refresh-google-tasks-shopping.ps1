$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$configPath = Join-Path $scriptDir "google-tasks-config.json"
$scriptPath = Join-Path $scriptDir "sync-google-tasks-shopping.mjs"

if (-not (Test-Path $configPath)) {
  Write-Error "Konfiguration fehlt: $configPath"
}

node $scriptPath --config="$configPath"
