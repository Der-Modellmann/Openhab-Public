#!/usr/bin/env bash
set -euo pipefail

CONFIG_PATH="/etc/openhab/services/google_hub_kueche_timers.json"
VENDOR_PATH="/etc/openhab/scripts/google_hub_timer_vendor"
GOOGLE_USERNAME="${GOOGLE_USERNAME:-user1@example.invalid}"
GOOGLE_PASSWORD="${GOOGLE_PASSWORD:-}"
GOOGLE_MASTER_TOKEN="${GOOGLE_MASTER_TOKEN:-}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --config=*)
      CONFIG_PATH="${1#*=}"
      ;;
    --vendor=*)
      VENDOR_PATH="${1#*=}"
      ;;
    --username=*)
      GOOGLE_USERNAME="${1#*=}"
      ;;
    --app-password=*)
      GOOGLE_PASSWORD="${1#*=}"
      ;;
    --master-token=*)
      GOOGLE_MASTER_TOKEN="${1#*=}"
      ;;
    *)
      echo "Unbekanntes Argument: $1" >&2
      exit 1
      ;;
  esac
  shift
done

if [[ ! -f "${CONFIG_PATH}" ]]; then
  echo "Konfiguration nicht gefunden: ${CONFIG_PATH}" >&2
  exit 1
fi

if [[ -z "${GOOGLE_PASSWORD}" && -z "${GOOGLE_MASTER_TOKEN}" ]]; then
  read -r -p "Google-Konto [${GOOGLE_USERNAME}]: " INPUT_GOOGLE_USERNAME
  GOOGLE_USERNAME="${INPUT_GOOGLE_USERNAME:-${GOOGLE_USERNAME}}"

  read -r -s -p "Google App-Passwort (leer lassen fuer Master-Token-Eingabe): " GOOGLE_PASSWORD
  echo

  if [[ -z "${GOOGLE_PASSWORD}" ]]; then
    read -r -s -p "Google Master-Token: " GOOGLE_MASTER_TOKEN
    echo
  fi
fi

if [[ -z "${GOOGLE_PASSWORD}" && -z "${GOOGLE_MASTER_TOKEN}" ]]; then
  echo "Weder App-Passwort noch Master-Token eingegeben." >&2
  exit 1
fi

python3 -m pip install --target "${VENDOR_PATH}" --upgrade glocaltokens >/dev/null

python3 - "${CONFIG_PATH}" "${GOOGLE_USERNAME}" "${GOOGLE_PASSWORD}" "${GOOGLE_MASTER_TOKEN}" <<'PY'
import json
import pathlib
import sys

config_path = pathlib.Path(sys.argv[1])
username = sys.argv[2]
password = sys.argv[3]
master_token = sys.argv[4]

data = json.loads(config_path.read_text(encoding="utf-8"))
data["google_username"] = username
data["google_password"] = password
data["google_master_token"] = master_token
data.setdefault("auth_retry_cooldown_seconds", 1800)
config_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
PY

python3 /etc/openhab/scripts/google_hub_kueche_timers.py --config "${CONFIG_PATH}"
