#!/bin/bash
# Reolink API Test mit Token – RLN36
# Erstellt für openHAB 5

NVR_IP="192.0.2.10"
USER="admin"
PASS="<REDACTED_SECRET>"
COOKIE_FILE="/tmp/reolink_cookie.txt"

# Login + Token abholen
LOGIN_RESPONSE=$(curl -s -X POST "http://$NVR_IP/cgi-bin/api.cgi?cmd=Login&token=null" \
  -H "Content-Type: application/json" \
  -c $COOKIE_FILE \
  -d "[{\"cmd\":\"Login\",\"param\":{\"User\":{\"userName\":\"$USER\",\"password\":\"$PASS\"}}}]")

# Token extrahieren
TOKEN=$(echo "$LOGIN_RESPONSE" | grep -oP '(?<="name" : ")[^"]+')

# Wenn Token leer ist → Fehler ausgeben
if [ -z "$TOKEN" ]; then
  echo "Fehler: Kein Token erhalten!"
  echo "$LOGIN_RESPONSE"
  exit 1
fi

# Testabfrage mit Token
RESULT=$(curl -s -b $COOKIE_FILE "http://$NVR_IP/cgi-bin/api.cgi?cmd=GetDevInfo&token=$TOKEN")

echo "$RESULT"
