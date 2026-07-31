#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE_DIR="/tmp/google-home-probe"
LOG_DIR="${STATE_DIR}/logs"
DISPLAY_NUM=":98"
DEBUG_PORT="47777"
PROFILE_DIR="/var/lib/openhab/.config/google-tv-dashboard/google-keep-browser-profile"

mkdir -p "${LOG_DIR}"

cleanup() {
  pkill -u openhab -f "Xvfb ${DISPLAY_NUM}" 2>/dev/null || true
  pkill -u openhab -f "chromium .*${DEBUG_PORT}" 2>/dev/null || true
  pkill -u openhab -f "openbox" 2>/dev/null || true
}

cleanup
sleep 1

nohup sudo -u openhab env HOME="/var/lib/openhab" DISPLAY="${DISPLAY_NUM}" XDG_RUNTIME_DIR="/var/lib/openhab/tmp" \
  Xvfb "${DISPLAY_NUM}" -screen 0 1440x1024x24 -ac -nolisten tcp >"${LOG_DIR}/xvfb.log" 2>&1 &

for _ in $(seq 1 20); do
  [[ -S "/tmp/.X11-unix/X${DISPLAY_NUM#:}" ]] && break
  sleep 0.5
done

nohup sudo -u openhab env HOME="/var/lib/openhab" DISPLAY="${DISPLAY_NUM}" XDG_RUNTIME_DIR="/var/lib/openhab/tmp" \
  openbox >"${LOG_DIR}/openbox.log" 2>&1 &

nohup sudo -u openhab env HOME="/var/lib/openhab" DISPLAY="${DISPLAY_NUM}" XDG_RUNTIME_DIR="/var/lib/openhab/tmp" \
  /usr/bin/chromium \
    --user-data-dir="${PROFILE_DIR}" \
    --profile-directory=Default \
    --no-first-run \
    --no-default-browser-check \
    --disable-session-crashed-bubble \
    --disable-features=Translate \
    --remote-debugging-port="${DEBUG_PORT}" \
    --window-size=1440,1024 \
    "https://home.google.com/" >"${LOG_DIR}/chromium.log" 2>&1 &

for _ in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:${DEBUG_PORT}/json/version" >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

cd "${SCRIPT_DIR}"
sudo -u openhab env HOME="/var/lib/openhab" XDG_RUNTIME_DIR="/var/lib/openhab/tmp" \
  node ./debug-google-home-devices.mjs \
    --config=./google-keep-config.json \
    --browser-url="http://127.0.0.1:${DEBUG_PORT}" \
    "$@"

cleanup
