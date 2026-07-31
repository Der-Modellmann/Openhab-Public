#!/bin/bash
# Reolink RLN36 – Alarm AUS
# Erstellt für openHAB 5

NVR_IP="192.0.2.10"
USER="admin"
PASS="<REDACTED_SECRET>"
COOKIE_FILE="/tmp/reolink_cookie.txt"

# Login + Token holen
LOGIN_RESPONSE=$(curl -s -X POST "http://$NVR_IP/cgi-bin/api.cgi?cmd=Login&token=null" \
  -H "Content-Type: application/json" \
  -c $COOKIE_FILE \
  -d "[{\"cmd\":\"Login\",\"param\":{\"User\":{\"userName\":\"$USER\",\"password\":\"$PASS\"}}}]")
TOKEN=$(echo "$LOGIN_RESPONSE" | grep -oP '(?<="name" : ")[^"]+')

if [ -z "$TOKEN" ]; then
  echo "❌ Fehler: Kein Token erhalten"
  exit 1
fi

# Alarm deaktivieren
curl -s -X POST "http://$NVR_IP/cgi-bin/api.cgi?cmd=SetMdAlarm&token=$TOKEN" \
  -H "Content-Type: application/json" \
  -b $COOKIE_FILE \
  -d '[{"cmd":"SetMdAlarm","param":{"Alarm":{"enable":0}}}]' > /dev/null

echo "✅ Reolink-Alarm deaktiviert."
