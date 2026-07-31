#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE_DIR="${SCRIPT_DIR}/.google-keep-remote-auth"

stop_pidfile() {
  local pidfile="$1"
  if [[ -f "${pidfile}" ]]; then
    local pid
    pid="$(cat "${pidfile}" 2>/dev/null || true)"
    if [[ -n "${pid}" ]] && kill -0 "${pid}" 2>/dev/null; then
      kill "${pid}" 2>/dev/null || true
      sleep 1
      kill -9 "${pid}" 2>/dev/null || true
    fi
    rm -f "${pidfile}"
  fi
}

if [[ -d "${STATE_DIR}" ]]; then
  stop_pidfile "${STATE_DIR}/websockify.pid"
  stop_pidfile "${STATE_DIR}/x11vnc.pid"
  stop_pidfile "${STATE_DIR}/chromium.pid"
  stop_pidfile "${STATE_DIR}/openbox.pid"
  stop_pidfile "${STATE_DIR}/xvfb.pid"
fi

pkill -u openhab -f "google-keep-browser-profile" 2>/dev/null || true
pkill -u openhab -f "Xvfb :99" 2>/dev/null || true
pkill -u openhab -f "x11vnc .*5901" 2>/dev/null || true
pkill -u openhab -f "websockify .*6080" 2>/dev/null || true

echo "Temporäre Google-Keep-Login-Oberfläche wurde beendet."
