# Wenn ein Beispiel nicht funktioniert

Am schnellsten kommt man weiter, wenn man den Weg eines Werts in kleinen Schritten prüft: Gerät, Verbindung, [Thing](begriffe.md#thing), [Channel](begriffe.md#channel), [Item](begriffe.md#item), Regel, Anzeige.

Ändere zunächst nur eine Stelle. Wenn gleichzeitig [Topic](begriffe.md#topic-und-payload), Item-Name und Regel geändert werden, ist danach schwer zu erkennen, was geholfen hat.

## An welcher Stelle bleibt es stehen?

| Beobachtung | Nächster sinnvoller Check |
| --- | --- |
| Ein Item fehlt vollständig | Items-Datei geladen? Richtiger Ordner und Endung? [Syntaxfehler](begriffe.md#log-und-syntaxfehler) im Log? |
| Thing ist OFFLINE | Die Statusdetails öffnen. [Broker](begriffe.md#mqtt-broker), Netzwerk und Zugangsdaten prüfen. |
| Thing ist ONLINE, Item bleibt [NULL](begriffe.md#null-und-undef) | Gibt es eine echte Nachricht auf dem Channel-Topic? Stimmt der Channel-Link? |
| Zahlenwert bleibt leer | [JSON-Nachricht](begriffe.md#json) und Pfad vergleichen. Ist [JSONPath](begriffe.md#jsonpath) installiert? |
| Anzeige ändert sich, Gerät reagiert nicht | Wurde nur der Zustand vorhergesagt? Befehlstopic und echte Rückmeldung prüfen. |
| Regel bleibt still | Passt der [Trigger](begriffe.md#trigger) zu command, update oder change? |
| Regel läuft doppelt | Gleicher Code zusätzlich in [MainUI](begriffe.md#mainui) oder zweiter Datei vorhanden? |
| Verlauf fehlt | Numerischer Zustand, [Persistenzdienst](begriffe.md#persistence-und-rrd4j) und erste Speicherpunkte prüfen. |

## Befehle und Zustände auseinanderhalten

Ein Befehl wie ON ist ein Auftrag. Ein Update meldet einen Zustand. Eine Änderung ist ein Update mit einem anderen Zustand als vorher.

Die [kleine Einstiegsregel](erste-schritte.md) reagiert auf einen Befehl. Sendest du ihr nur ein Update, muss diese Regel nicht laufen. Umgekehrt bedeutet eine sichtbare ON-Anzeige bei normalem [Autoupdate](begriffe.md#autoupdate) noch nicht, dass die Steckdose den Befehl bestätigt hat.

## Die passenden Logs lesen

`openhab.log` enthält unter anderem Ladefehler und Meldungen aus Regeln. `events.log` zeigt je nach Logging-Konfiguration Befehle und Zustandsereignisse.

Bei einer üblichen openHABian-Installation liegen sie unter `/var/log/openhab/`. Andere Installationen nutzen andere Pfade oder Container-Logs. Eine vorhandene Loganzeige ist genauso geeignet; für die ersten Schritte brauchst du keine geänderten Log-Level.

Suche nach dem betroffenen Item-Namen und dem Zeitpunkt deines Tests. Beginne beim ersten Fehler nach dem Speichern der Datei: Spätere Meldungen können nur Folgefehler sein.

## MQTT getrennt prüfen

Mit einem [MQTT-Client](begriffe.md#mqtt-client) lassen sich dieselben Topics wie im Thing abonnieren. Kommt dort keine Nachricht, hilft eine geänderte [Sitemap](begriffe.md#basic-ui-und-sitemap) nicht weiter. Kommt JSON an, vergleiche den tatsächlichen Inhalt mit der Transformation.

Veröffentliche Testnachrichten nur auf eigenen Testtopics. Ein scheinbar plausibler [retained](begriffe.md#retained) Wert kann ein fehlendes Gerät verdecken.

## Eine hilfreiche Fehlermeldung schreiben

Für ein [Issue](https://github.com/Der-Modellmann/Openhab-Public/issues) reichen meist:

- Link zur Anleitung und der betroffene Schritt.
- openHAB-Version und verwendete [Add-ons](begriffe.md#add-on-und-binding).
- Erwartetes und tatsächliches Ergebnis.
- Der kleine relevante Dateiausschnitt und die erste passende Logmeldung.

Entferne vorher Passwörter, Tokens, private Adressen und persönliche Angaben. Bitte keine komplette, ungeprüfte Konfiguration hochladen.

Quelle: [openHAB Logging](https://www.openhab.org/docs/administration/logging.html).
