#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE_DIR="${SCRIPT_DIR}/.google-keep-remote-auth"
LOG_DIR="${STATE_DIR}/logs"
DISPLAY_NUM=":99"
VNC_PORT="5901"
NOVNC_PORT="6080"
OPENHAB_HOME="/var/lib/openhab"
CONFIG_PATH="${SCRIPT_DIR}/google-keep-config.json"
PASSWORD_FILE="${STATE_DIR}/vnc-password.txt"
PASSWORD_HASH_FILE="${STATE_DIR}/vnc-password.x11vnc"

mkdir -p "${LOG_DIR}"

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

start_bg() {
  local name="$1"
  local command="$2"
  local pidfile="${STATE_DIR}/${name}.pid"
  stop_pidfile "${pidfile}"

  nohup bash -lc "${command}" >"${LOG_DIR}/${name}.log" 2>&1 &
  echo "$!" >"${pidfile}"
}

start_openhab_bg() {
  local name="$1"
  local command="$2"
  local pidfile="${STATE_DIR}/${name}.pid"
  stop_pidfile "${pidfile}"

  nohup sudo -u openhab env HOME="${OPENHAB_HOME}" DISPLAY="${DISPLAY_NUM}" XDG_RUNTIME_DIR="${OPENHAB_HOME}/tmp" \
    bash -lc "${command}" >"${LOG_DIR}/${name}.log" 2>&1 &
  echo "$!" >"${pidfile}"
}

if [[ ! -f "${CONFIG_PATH}" ]]; then
  echo "Konfiguration fehlt: ${CONFIG_PATH}" >&2
  exit 1
fi

if [[ ! -f "${PASSWORD_FILE}" ]]; then
  PASSWORD="$(node -e "const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; let out=''; for (let i = 0; i < 10; i += 1) out += chars[Math.floor(Math.random() * chars.length)]; process.stdout.write(out);")"
  printf '%s\n' "${PASSWORD}" >"${PASSWORD_FILE}"
  chmod 600 "${PASSWORD_FILE}"
else
  PASSWORD="$(tr -d '\r\n' <"${PASSWORD_FILE}")"
fi

x11vnc -storepasswd "${PASSWORD}" "${PASSWORD_HASH_FILE}" >/dev/null
chown openhab:openhab "${PASSWORD_HASH_FILE}"
chmod 640 "${PASSWORD_HASH_FILE}"

pkill -u openhab -f "google-keep-browser-profile" 2>/dev/null || true
pkill -u openhab -f "Xvfb ${DISPLAY_NUM}" 2>/dev/null || true
pkill -u openhab -f "x11vnc .*${VNC_PORT}" 2>/dev/null || true
pkill -u openhab -f "websockify .*${NOVNC_PORT}" 2>/dev/null || true
sleep 1

start_openhab_bg "xvfb" "exec Xvfb ${DISPLAY_NUM} -screen 0 1440x1024x24 -ac -nolisten tcp"

for _ in $(seq 1 20); do
  if [[ -S "/tmp/.X11-unix/X${DISPLAY_NUM#:}" ]]; then
    break
  fi
  sleep 0.5
done

if [[ ! -S "/tmp/.X11-unix/X${DISPLAY_NUM#:}" ]]; then
  echo "Xvfb konnte nicht gestartet werden." >&2
  exit 1
fi

start_openhab_bg "openbox" "exec openbox"
start_openhab_bg "chromium" "cd '${SCRIPT_DIR}' && exec node ./google-keep-auth.mjs --config='${CONFIG_PATH}' --launch-only"
start_openhab_bg "x11vnc" "exec x11vnc -display ${DISPLAY_NUM} -rfbport ${VNC_PORT} -rfbauth '${PASSWORD_HASH_FILE}' -forever -shared"
start_openhab_bg "websockify" "exec websockify --web /usr/share/novnc/ ${NOVNC_PORT} localhost:${VNC_PORT}"

sleep 3

echo "Temporäre Google-Keep-Login-Oberfläche läuft."
echo "noVNC-URL: http://192.0.2.10:${NOVNC_PORT}/vnc.html?autoconnect=1&resize=remote"
echo "VNC-Passwort: ${PASSWORD}"
echo "Nach dem Login bitte Bescheid geben, dann prüfe ich das Profil und schalte die Oberfläche wieder ab."
