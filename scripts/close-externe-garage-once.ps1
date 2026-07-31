Start-Sleep -Seconds 120
try {
  & curl.exe -sS "http://192.0.2.10/?m=1&o=1" | Out-Null
} catch {
}
