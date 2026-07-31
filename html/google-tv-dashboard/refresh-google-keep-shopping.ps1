$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$configPath = Join-Path $scriptDir "google-keep-config.json"
$shoppingScriptPath = Join-Path $scriptDir "sync-google-keep-shopping.mjs"
$todoScriptPath = Join-Path $scriptDir "sync-google-keep-todo.mjs"

if (-not (Test-Path $configPath)) {
  Write-Error "Konfiguration fehlt: $configPath"
}

node $shoppingScriptPath --config="$configPath"
node $todoScriptPath --config="$configPath"
