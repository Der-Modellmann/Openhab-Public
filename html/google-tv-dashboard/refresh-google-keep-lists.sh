#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_PATH="${SCRIPT_DIR}/google-keep-config.json"
LOCK_PATH="${SCRIPT_DIR}/google-keep-refresh.lock"
SHOPPING_SCRIPT="${SCRIPT_DIR}/sync-google-keep-shopping.mjs"
TODO_SCRIPT="${SCRIPT_DIR}/sync-google-keep-todo.mjs"

if [[ ! -f "${CONFIG_PATH}" ]]; then
  echo "Konfiguration fehlt: ${CONFIG_PATH}" >&2
  exit 1
fi

NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
if [[ -z "${NODE_BIN}" ]]; then
  echo "Node.js wurde nicht gefunden." >&2
  exit 1
fi

if [[ "$(uname -s)" == "Linux" ]]; then
  if [[ -z "${HOME:-}" || ! -d "${HOME}" ]]; then
    export HOME="/var/lib/openhab"
  fi

  export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-${HOME}/tmp}"
  mkdir -p "${XDG_RUNTIME_DIR}"
  chmod 700 "${XDG_RUNTIME_DIR}" 2>/dev/null || true

  KEEP_PROFILE_DIR="${HOME}/.config/google-tv-dashboard/google-keep-browser-profile"
  if pgrep -f "${KEEP_PROFILE_DIR}" >/dev/null 2>&1; then
    pkill -f "${KEEP_PROFILE_DIR}" >/dev/null 2>&1 || true
    sleep 2
  fi

  rm -f "${KEEP_PROFILE_DIR}/SingletonLock" \
        "${KEEP_PROFILE_DIR}/SingletonSocket" \
        "${KEEP_PROFILE_DIR}/SingletonCookie" 2>/dev/null || true
fi

USE_XVFB="false"
if [[ "$(uname -s)" == "Linux" ]] && [[ -z "${DISPLAY:-}" ]] && command -v xvfb-run >/dev/null 2>&1; then
  USE_XVFB="true"
fi

if command -v flock >/dev/null 2>&1; then
  exec 9>"${LOCK_PATH}"
  if ! flock -n 9; then
    echo "Google-Keep-Refresh laeuft bereits, ueberspringe."
    exit 0
  fi
fi

run_sync() {
  local script_path="$1"

  if [[ "${USE_XVFB}" == "true" ]]; then
    xvfb-run -a --server-args="-screen 0 1440x1024x24 -ac" \
      "${NODE_BIN}" "${script_path}" --config="${CONFIG_PATH}"
  else
    "${NODE_BIN}" "${script_path}" --config="${CONFIG_PATH}"
  fi
}

echo "Starte Google-Keep-Refresh: $(date --iso-8601=seconds)"
run_sync "${SHOPPING_SCRIPT}"
run_sync "${TODO_SCRIPT}"
echo "Google-Keep-Refresh beendet: $(date --iso-8601=seconds)"
