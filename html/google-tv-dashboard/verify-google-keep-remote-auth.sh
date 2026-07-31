#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_PATH="${SCRIPT_DIR}/google-keep-config.json"

cd "${SCRIPT_DIR}"
sudo -u openhab env HOME="/var/lib/openhab" XDG_RUNTIME_DIR="/var/lib/openhab/tmp" \
  node ./google-keep-auth.mjs --config="${CONFIG_PATH}" --verify-only
