# OpenHAB Google TV Dashboard

Diese Seite liegt unter:

`/static/google-tv-dashboard/`

Beispiel:

`http://OPENHAB-IP:8080/static/google-tv-dashboard/`

## Zweck

Eine DAKboard-aehnliche Vollbild-Startseite fuer Google TV oder andere Kiosk-Geraete, direkt auf Basis deiner vorhandenen openHAB-Items.

## Enthaltene Bereiche

- grosse Uhr und Datum
- naechster Termin
- Agenda fuer heute und morgen
- Wetterkarte
- Energiekarte mit PV, Haus, Netz und Batterie
- Raumkarte fuer Wohnzimmer, Kueche, Bad und Batterietemperatur

## Authentifizierung

Die Seite nutzt die openHAB-REST-API.

Wenn dein Browser auf dem gleichen openHAB bereits angemeldet ist, reicht das oft schon.

Falls du einen API-Token verwenden willst:

- einmalig mit Token aufrufen:
  `http://OPENHAB-IP:8080/static/google-tv-dashboard/?saveToken=DEIN_TOKEN`
- danach kann die Seite normal ohne Query-Parameter laufen

Alternativ:

- `?token=DEIN_TOKEN`
- `?base=http://OPENHAB-IP:8080`

## Wichtige Item-Namen

Die Zuordnung steht in [app.js](O:\html\google-tv-dashboard\app.js) im `CONFIG.items` Block.

Aktuell sind unter anderem diese vorhandenen Items eingebunden:

- `next_event_name`
- `next_event_at`
- `current_first_event_name`
- `first_event_name_tomorrow`
- `WS3500OutTemp`
- `WS3500OutHum`
- `Tripower_AC_ActivePower`
- `TotalPowerConsumption`
- `SunnyIsland_Battery_SOC`
- `WZ_Heizung_ActTemp`
- `KUE_Heizung_ActTemp`
- `BAD_Heizung_ActTemp`

## Google-TV-Einsatz

Empfohlener Start:

1. Die URL in einem Kiosk-Browser auf dem Google-TV-Geraet hinterlegen.
2. Auto-Start und Fullscreen im Kiosk-Browser aktivieren.
3. Falls noetig, den Token einmal ueber `?saveToken=` setzen.

## Google-Keep-Listen

Die Einkaufsliste und die To-do-Liste koennen direkt aus Google-Keep-Checklisten gelesen werden, ohne OAuth-Client und ohne Master-Token.

Dateien dafuer:

- [google-keep-config.example.json](O:\html\google-tv-dashboard\google-keep-config.example.json)
- [google-keep-auth.mjs](O:\html\google-tv-dashboard\google-keep-auth.mjs)
- [sync-google-keep-shopping.mjs](O:\html\google-tv-dashboard\sync-google-keep-shopping.mjs)
- [sync-google-keep-todo.mjs](O:\html\google-tv-dashboard\sync-google-keep-todo.mjs)
- [refresh-google-keep-shopping.ps1](O:\html\google-tv-dashboard\refresh-google-keep-shopping.ps1)
- [refresh-google-keep-lists.sh](O:\html\google-tv-dashboard\refresh-google-keep-lists.sh)
- [start-google-keep-remote-auth.sh](O:\html\google-tv-dashboard\start-google-keep-remote-auth.sh)
- [verify-google-keep-remote-auth.sh](O:\html\google-tv-dashboard\verify-google-keep-remote-auth.sh)
- [stop-google-keep-remote-auth.sh](O:\html\google-tv-dashboard\stop-google-keep-remote-auth.sh)
- [google-tv-dashboard-keep-refresh.service](O:\html\google-tv-dashboard\google-tv-dashboard-keep-refresh.service)
- [google-tv-dashboard-keep-refresh.timer](O:\html\google-tv-dashboard\google-tv-dashboard-keep-refresh.timer)
- [google_keep_dashboard_refresh.js](O:\automation\js\google_keep_dashboard_refresh.js)

Einrichtung:

1. Die Beispieldatei nach `google-keep-config.json` kopieren.
2. `noteTitle` auf den exakten Titel deiner Keep-Einkaufsliste setzen, zum Beispiel `Einkaufsliste`.
3. `todoNoteTitle` auf den exakten Titel deiner Keep-To-do-Liste setzen, zum Beispiel `ToDo`.
4. Einmal die Browser-Anmeldung fuer das lokale Keep-Profil starten:
   `node .\google-keep-auth.mjs --config=.\google-keep-config.json`
5. Im geoeffneten Chrome-Fenster bei Google anmelden und warten, bis Keep normal sichtbar ist.
6. Danach im Terminal Enter druecken.
7. Jetzt die Listen synchronisieren:
   `node .\sync-google-keep-shopping.mjs --config=.\google-keep-config.json`
   `node .\sync-google-keep-todo.mjs --config=.\google-keep-config.json`
8. Optional regelmaessig ausfuehren:
   `.\refresh-google-keep-shopping.ps1`

Wichtig:

- Die Dashboard-Listen lesen Google Keep aktuell einseitig.
- Aenderungen im Dashboard selbst werden nicht nach Google Keep zurueckgeschrieben.
- Der Sync nutzt einen lokalen Chrome-Profilordner und liest die sichtbare Keep-Weboberflaeche.
- Dieser Weg ist ein Workaround, weil die offizielle Keep-API fuer private Konten praktisch unzuverlaessig ist.
- Browser-Pfad und Profilordner werden jetzt automatisch passend fuer Windows oder Linux erkannt, solange Chrome oder Chromium installiert ist.
- Auf dem Raspberry Pi wird der Sync mit nicht-headless Chromium in einem virtuellen X-Display ausgefuehrt, damit Google Keep die vorhandene Anmeldung sauber akzeptiert.

## Raspberry Pi statt Windows

Wenn das Dashboard auf dem Raspberry Pi unter `192.0.2.10` laufen soll, muss auch der Keep-Refresh dort laufen und nicht ueber die Windows-Aufgabenplanung.

Dateien dafuer:

- [refresh-google-keep-lists.sh](O:\html\google-tv-dashboard\refresh-google-keep-lists.sh)
- [google-tv-dashboard-keep-refresh.service](O:\html\google-tv-dashboard\google-tv-dashboard-keep-refresh.service)
- [google-tv-dashboard-keep-refresh.timer](O:\html\google-tv-dashboard\google-tv-dashboard-keep-refresh.timer)

Vorgehen auf dem Raspi:

1. Auf dem Raspi `node` sowie Chrome oder Chromium installieren.
2. Das Shell-Skript ausfuehrbar machen:
   `chmod +x /etc/openhab/html/google-tv-dashboard/refresh-google-keep-lists.sh`
3. Fuer die einmalige Anmeldung testweise sichtbar starten:
   `cd /etc/openhab/html/google-tv-dashboard`
   `node ./google-keep-auth.mjs --config=./google-keep-config.json`
4. Im Browser bei Google anmelden, warten bis Keep sichtbar ist und erst dann im Terminal Enter druecken.
5. Danach einen manuellen Test machen:
   `bash /etc/openhab/html/google-tv-dashboard/refresh-google-keep-lists.sh`
6. Optional die beiden `systemd`-Dateien nach `/etc/systemd/system/` kopieren.
7. Danach aktivieren:
   `sudo systemctl daemon-reload`
   `sudo systemctl enable --now google-tv-dashboard-keep-refresh.timer`
8. Status pruefen:
   `systemctl status google-tv-dashboard-keep-refresh.timer`
   `systemctl list-timers | grep google-tv-dashboard-keep-refresh`

Wichtig:

- Die bisherige Windows-Aufgabe war nur ein lokaler Workaround.
- Fuer den Raspi muss die Google-Keep-Anmeldung auch im Raspi-Browserprofil vorhanden sein; das Windows-Profil reicht dafuer nicht.
- Wenn der Raspi ohne Desktop laeuft, kann die einmalige Anmeldung ueber die temporaere noVNC-Oberflaeche erfolgen:
  `bash /etc/openhab/html/google-tv-dashboard/start-google-keep-remote-auth.sh`
  Danach die ausgegebene URL im Windows-Browser oeffnen, anmelden und anschliessend pruefen mit:
  `bash /etc/openhab/html/google-tv-dashboard/verify-google-keep-remote-auth.sh`

## Direkt in openHAB

Zusatzlich gibt es jetzt eine openHAB-JavaScript-Regel unter [google_keep_dashboard_refresh.js](O:\automation\js\google_keep_dashboard_refresh.js).

Sie startet den Keep-Refresh:

- beim openHAB-Start
- danach alle 5 Minuten

Damit kann openHAB den Abruf selbst takten, ohne Windows-Aufgabenplanung. Der eigentliche Sync bleibt dabei im Shell-Skript, damit alles an einer Stelle bleibt.

## Google-Tasks als Fallback

Die fruehere Google-Tasks-Variante liegt weiter im Ordner und kann bei Bedarf wieder aktiviert werden:

- [google-tasks-config.example.json](O:\html\google-tv-dashboard\google-tasks-config.example.json)
- [google-tasks-auth.mjs](O:\html\google-tv-dashboard\google-tasks-auth.mjs)
- [sync-google-tasks-shopping.mjs](O:\html\google-tv-dashboard\sync-google-tasks-shopping.mjs)
- [refresh-google-tasks-shopping.ps1](O:\html\google-tv-dashboard\refresh-google-tasks-shopping.ps1)

## Naechster sinnvoller Schritt

Wenn du willst, koennen wir als Naechstes eine zweite Variante bauen:

- dunkles DAKboard-/MagicMirror-Styling
- kuechenspezifisches Layout
- Foto-/Webcam-Hintergrund
- Touch- oder Fernbedienungsseiten fuer mehrere Screens
