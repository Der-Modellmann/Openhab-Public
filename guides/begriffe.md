# Begriffe einfach erklärt

Du musst diese Seite nicht von Anfang bis Ende lesen. Die verlinkten Wörter in den Anleitungen führen direkt zur passenden Stelle. Unter jeder Erklärung steht, wo du genauer nachlesen kannst. Die openHAB- und Herstellerhandbücher sind überwiegend auf Englisch.

## Item

Ein Item ist ein benannter Wert oder Schalter in openHAB. `Guide_Test_Light` ist zum Beispiel der Name eines Switch-Items. Ein Item kann mit einem Gerät verbunden sein oder nur zum Testen dienen. Number steht für eine Zahl, String für Text und DateTime für einen Zeitpunkt.

[Erstes Beispiel ohne Gerät](erste-schritte.md) · [Item-Typen und Schreibweise im openHAB-Handbuch](https://www.openhab.org/docs/configuration/items.html)

## Thing

Ein Thing beschreibt eine Geräte- oder Dienstanbindung in openHAB, etwa eine MQTT-Steckdose. Seine Verbindung kann ONLINE oder OFFLINE sein. Ein Thing ersetzt noch keinen bedienbaren Schalter; dafür wird ein Item mit einem Channel verbunden.

[Things im openHAB-Handbuch](https://www.openhab.org/docs/concepts/things.html)

## Channel

Ein Channel ist eine einzelne Funktion oder ein Wert eines Things: zum Beispiel „Relais schalten“ oder „Temperatur lesen“. Der Channel-Link verbindet diesen Kanal mit einem Item. Eine Channel-UID ist die vollständige Kennung dieses Kanals.

[Things, Channels und Verknüpfungen](https://www.openhab.org/docs/concepts/things.html)

## Bridge

Eine Bridge ist in openHAB ein übergeordnetes Thing für eine gemeinsame Verbindung. Beim MQTT-Beispiel enthält sie die Verbindung zum Broker. Die Geräte-Things verwenden diese Bridge, statt jeweils eine eigene Brokerverbindung einzurichten.

[Erklärung im Things-Handbuch](https://www.openhab.org/docs/concepts/things.html) · [Broker-Bridge im Beispiel](mqtt-tasmota.md)

## UID

UID bedeutet eindeutige Kennung. `mqtt:topic:demo:demo_light:power` bezeichnet beispielsweise einen bestimmten Channel. Das ist etwas anderes als eine frei gewählte Beschriftung. Ein abweichendes Zeichen kann dazu führen, dass der Link zum falschen oder zu keinem Channel zeigt.

[Thing-Konfiguration und Kennungen](https://www.openhab.org/docs/configuration/things.html)

## Add-on und Binding

Ein Add-on ist eine Erweiterung für openHAB. Ein Binding ist eine bestimmte Art von Add-on: Es bindet Geräte oder Dienste an. Das MQTT-Binding kümmert sich zum Beispiel um MQTT-Verbindungen. Weitere Add-ons stellen Oberflächen, Programmiersprachen oder Datenverarbeitung bereit.

Benötigte Erweiterungen findest du im Add-on Store der MainUI. Suche nach dem Namen aus der jeweiligen Anleitung.

[Add-ons installieren](https://www.openhab.org/docs/configuration/addons.html)

## MainUI

Die MainUI ist die Verwaltungsoberfläche, die du im Browser an deinem openHAB-Server öffnest. Dort prüfst du unter anderem Things, Items und installierte Erweiterungen. In Dateien angelegte Konfiguration wird dort angezeigt; Änderungen daran gehören weiterhin in die Dateien.

[Einstieg in die Oberfläche](https://www.openhab.org/docs/tutorial/first_steps)

## Basic UI und Sitemap

Basic UI ist eine zusätzliche Bedienoberfläche. Eine Sitemap ist die Textdatei, aus der Basic UI eine Seite mit Schaltern, Texten und Diagrammen erstellt. Sie ist keine automatisch erzeugte MainUI-Seite.

In einer Sitemap fasst ein `Frame` Elemente unter einer Überschrift zusammen. `Setpoint` verändert eine Zahl schrittweise, `Chart` zeigt einen Verlauf. `mappings` legt fest, welche beschrifteten Buttons welche Befehle senden.

[Eine kleine Sitemap bauen](bedienseite.md) · [Alle Sitemap-Elemente im Handbuch](https://www.openhab.org/docs/ui/sitemaps.html)

## Konfigurationsordner

Hier liegen deine openHAB-Dateien, zum Beispiel die Unterordner `items`, `things` und `rules`. Bei openHABian ist das meist `/etc/openhab`. Eine Freigabe auf deinem PC oder eine Docker-Installation kann anders aussehen. `conf/items/test.items` meint in den Anleitungen: Datei `test.items` im Unterordner `items` dieses Konfigurationsordners.

[Dateibasierte Konfiguration](https://www.openhab.org/docs/configuration/)

## Rules DSL

Rules DSL ist eine Sprache für openHAB-Regeln in `.rules`-Dateien. Zwischen `when` und `then` steht, wann die Regel startet. Nach `then` steht, was sie ausführt. Das ist eine andere Schreibweise als JavaScript; Code aus den beiden Sprachen lässt sich nicht einfach mischen.

[Erste DSL-Regel](erste-schritte.md) · [Rules-DSL-Handbuch](https://www.openhab.org/docs/configuration/rules-dsl.html)

## Trigger

Ein Trigger ist der Auslöser einer Regel. Das kann ein Befehl an ein Item, ein geänderter Wert oder ein Sonnenuntergang sein. Ein Command-Trigger wartet auf einen Befehl; ein Update-Trigger auf eine Zustandsmeldung.

[Regelauslöser im Handbuch](https://www.openhab.org/docs/configuration/rules-dsl.html)

## Befehl und Update

Ein Befehl ist ein Auftrag: „Schalte ein“. Ein Update ist eine Zustandsmeldung: „Der Zustand ist ON“. `sendCommand` sendet einen Auftrag, `postUpdate` trägt einen Zustand ein. `received command` reagiert auf einen Befehl, `received update` auf eine Meldung und `changed` nur auf einen tatsächlich anderen Zustand.

[Den Unterschied ausprobieren](erste-schritte.md) · [Regeltrigger nachlesen](https://www.openhab.org/docs/configuration/rules-dsl.html)

## Autoupdate

Autoupdate versucht nach einem Befehl vorherzusagen, welchen Zustand das Item haben wird. Deshalb kann ein Schalter bereits ON anzeigen, bevor eine Geräterückmeldung angekommen ist. Mit `autoupdate="false"` wartet das Item auf ein Update, etwa vom Binding.

[Autoupdate in der Item-Dokumentation](https://www.openhab.org/docs/configuration/items.html#parameter-autoupdate)

## NULL und UNDEF

NULL heißt bei einem Item: Es gibt noch keinen initialisierten Zustand. UNDEF bedeutet: Der Zustand ist undefiniert oder konnte nicht sinnvoll bestimmt werden. Beides ist etwas anderes als die Zahl 0 oder der Schaltzustand OFF.

[Item-Zustände](https://www.openhab.org/docs/concepts/items.html)

## MQTT

MQTT ist ein Verfahren zum Austausch kleiner Nachrichten. Geräte und Programme schicken Nachrichten über eine Vermittlungsstelle, den Broker. Der Broker verteilt sie an die Teilnehmer, die das passende Topic abonniert haben.

[MQTT-Anbindung in openHAB](https://www.openhab.org/addons/bindings/mqtt/)

## MQTT-Broker

Der Broker nimmt MQTT-Nachrichten entgegen und verteilt sie. Tasmota und openHAB verbinden sich beide mit ihm. Mosquitto ist ein verbreitetes Brokerprogramm. Das Installieren des MQTT-Bindings allein installiert noch keinen Broker.

[MQTT-Konfiguration in openHAB](https://www.openhab.org/addons/bindings/mqtt/) · [Mosquitto-Projekt](https://mosquitto.org/)

## MQTT-Client

Ein Client ist ein Teilnehmer, der sich mit dem Broker verbindet. Ein Tasmota-Gerät ist ebenso ein Client wie openHAB. Mit einem zusätzlichen Programm kannst du Nachrichten ansehen, um Fehler zu suchen.

Ein Beispiel mit grafischer Oberfläche ist [MQTT Explorer](https://mqtt-explorer.com/). Verbinde ihn mit deinem Broker und abonniere zunächst nur das Topic aus der Anleitung. Dafür brauchst du dessen Adresse und gegebenenfalls Zugangsdaten.

## Topic und Payload

Das Topic ist die Adresse einer MQTT-Nachricht, etwa `tele/demo_light/LWT`. Die Payload ist ihr Inhalt, zum Beispiel `Online`. „Abonnieren“ bedeutet: Nachrichten für dieses Topic empfangen. „Veröffentlichen“ bedeutet: eine Nachricht dorthin senden.

Groß- und Kleinschreibung zählen. Schrägstriche gliedern ein Topic; es ist aber kein Dateipfad auf deinem PC.

[Topics und Nachrichten bei Tasmota](https://tasmota.github.io/docs/MQTT/)

## Tasmota und FullTopic

Tasmota ist eine alternative Gerätesoftware, unter anderem für passende WLAN-Schalter und Sensoren. Unsere Anleitung setzt ein bereits eingerichtetes Tasmota-Gerät voraus; das Installieren von openHAB macht aus einem beliebigen WLAN-Gerät kein Tasmota-Gerät.

FullTopic ist bei Tasmota das Muster für MQTT-Topics. Aus `%prefix%/%topic%/` werden mit dem Gerätenamen und einem Nachrichtenpräfix die tatsächlichen Topics. Passt das Muster nicht zum Beispiel, musst du die Topics entsprechend ändern.

[Tasmota-Einstieg](https://tasmota.github.io/docs/Getting-Started/) · [MQTT und FullTopic](https://tasmota.github.io/docs/MQTT/)

## JSON

JSON ist eine Schreibweise für strukturierte Daten. In `{"Temperature":21.4}` steht zum Namen Temperature der Wert 21.4. Geschweifte Klammern, Anführungszeichen und Punkte haben eine Bedeutung und dürfen nicht beliebig verändert werden.

[JSON auf Deutsch erklärt bei MDN](https://developer.mozilla.org/de/docs/Learn_web_development/Core/Scripting/JSON)

## JSONPath

Mit JSONPath wählst du einen bestimmten Wert aus JSON aus. `$.HTU21.Temperature` heißt: Gehe zum Eintrag HTU21 und darin zum Wert Temperature. In openHAB wird für die gezeigten MQTT-Transformationen das JSONPath-Add-on benötigt.

Eine Transformation ist hier einfach eine Umwandlung der empfangenen Nachricht in den gesuchten Wert.

[Sensorbeispiel](mqtt-sensor.md) · [JSONPath-Transformation in openHAB](https://www.openhab.org/addons/transformations/jsonpath/)

## Telemetrie

Telemetrie sind vom Gerät übermittelte Mess- oder Statusdaten. Ein Sensor kann Temperatur und Luftfeuchte regelmäßig gemeinsam melden. Bei Tasmota liegen solche Nachrichten üblicherweise unter Topics mit dem Präfix `tele/`.

[Tasmota-Nachrichten und Topics](https://tasmota.github.io/docs/MQTT/)

## LWT und Keepalive

LWT steht für Last Will and Testament. Ein MQTT-Client hinterlegt beim Broker eine Nachricht für den Fall, dass seine Verbindung unerwartet abbricht. So kann der Broker einen Ausfall melden, obwohl das Gerät selbst nichts mehr senden kann.

Keepalive hilft dem Broker zu erkennen, ob die Verbindung noch lebt. Deshalb erscheint eine Offline-Meldung nach dem Stromziehen nicht unbedingt sofort.

[Erreichbarkeit ausprobieren](mqtt-erreichbarkeit.md) · [LWT und Keepalive bei Tasmota](https://tasmota.github.io/docs/MQTT/)

## Retained

Eine retained Nachricht bleibt als letzter gespeicherter Wert für ihr Topic beim Broker liegen. Neue Abonnenten können sie sofort erhalten. Sie muss deshalb nicht gerade frisch vom Gerät gesendet worden sein.

Ein alter gespeicherter Temperaturwert ist kein Lebenszeichen des Sensors.

[Retained-Nachrichten bei Tasmota](https://tasmota.github.io/docs/MQTT/)

## TLS

TLS verschlüsselt eine Netzwerkverbindung. Bei MQTT müssen Broker und Client passende Einstellungen verwenden; eine verschlüsselte Verbindung wird nicht dadurch eingerichtet, dass nur eine Portnummer geändert wird. Die einfachen Brokerbeispiele dieser Sammlung nehmen ein lokales, unverschlüsseltes Testnetz an.

[MQTT-Verbindungseinstellungen in openHAB](https://www.openhab.org/addons/bindings/mqtt/)

## WLED, Segment und Preset

WLED ist eine Software zum Steuern geeigneter LED-Controller. Ein Segment ist ein separat steuerbarer Bereich der angeschlossenen LEDs. Segment 0 ist die Kennung, auf die sich das Einsteigerbeispiel bezieht.

Ein Preset speichert eine Beleuchtungseinstellung. Effekt bezeichnet eine Animation, Palette eine Zusammenstellung von Farben.

[WLED-Schnellstart](https://kno.wled.ge/basics/getting-started/) · [WLED-Binding in openHAB](https://www.openhab.org/addons/bindings/wled/)

## Astro

Das Astro-Binding berechnet Sonnen- und Mondinformationen für einen Standort. Es liefert sowohl Uhrzeiten als auch Ereignisse, auf die Regeln reagieren können. Ein Ereignis „Sonnenuntergang startet“ ist etwas anderes als ein Item, in dem nur die Uhrzeit des Sonnenuntergangs steht.

[Astro-Beispiel](sonnenuntergang.md) · [Astro-Binding](https://www.openhab.org/addons/bindings/astro/)

## Hysterese

Hysterese bedeutet hier: Einschalten und Ausschalten haben unterschiedliche Grenzen. Unter 5 °C geht die Anzeige an, ab 7 °C wieder aus. Zwischen 5 und 7 °C bleibt der bisherige Zustand erhalten. So wird nicht bei jeder kleinen Schwankung hin- und hergeschaltet.

[Die beiden Grenzen Schritt für Schritt testen](schwellwert.md)

## Expire

Expire ist eine Zeitbegrenzung an einem Item. Nach der eingestellten Zeit wird ein Zustand gesetzt oder ein Befehl gesendet. Je nach Einstellung können neue Befehle oder Updates die Zeit erneut starten.

[Nachlauf mit 30 Sekunden](automatisch-aus.md) · [Expire-Metadaten nachlesen](https://www.openhab.org/docs/configuration/items.html#parameter-expire)

## JavaScript Scripting

JavaScript ist eine Programmiersprache. Das Add-on JavaScript Scripting stellt sie für Regeln in openHAB bereit. Es lädt die gezeigten Dateien aus `automation/js/` und stellt Funktionen wie `require('openhab')` zur Verfügung.

[Erste JavaScript-Regel](javascript-regel.md) · [Scripting-Add-on](https://www.openhab.org/addons/automation/jsscripting/)

## GraalJS und Nashorn

Beides sind Umgebungen, die JavaScript ausführen können. Die aktuelle JavaScript-Scripting-Erweiterung verwendet GraalJS. Nashorn gehört zu älteren openHAB-Beispielen. Ähnlich aussehender alter Code passt deshalb nicht immer zur aktuellen Umgebung.

[Welche Umgebung das Add-on verwendet](https://www.openhab.org/addons/automation/jsscripting/)

## Node.js

Node.js führt JavaScript außerhalb des Browsers aus. Es ist aber nicht die openHAB-Regelumgebung. Dass JavaScript auf dem PC ohne Syntaxfehler läuft, beweist noch nicht, dass die openHAB-Items, Trigger und Bibliotheken funktionieren.

[JavaScript in der richtigen openHAB-Umgebung ausführen](javascript-regel.md)

## Log und Syntaxfehler

Ein Log ist ein Protokoll dessen, was das Programm meldet. In `openhab.log` findest du zum Beispiel Ladefehler und Regelausgaben, in `events.log` je nach Konfiguration Befehle und Zustandsereignisse.

Ein Syntaxfehler ist ein Fehler in der Schreibweise des Codes, zum Beispiel eine fehlende Klammer. Er ist etwas anderes als eine falsche Brokeradresse: Dort kann die Datei korrekt geschrieben sein, aber die Verbindung trotzdem scheitern.

[Fehlersuche](fehlersuche.md) · [openHAB-Logs](https://www.openhab.org/docs/administration/logging.html)

## Persistence und RRD4J

Persistence, auf Deutsch Persistenz, bedeutet: Zustände über längere Zeit speichern. RRD4J ist einer der dafür verfügbaren Dienste. Damit lassen sich Zahlenverläufe anzeigen; ältere Daten werden verdichtet. Ein Chart ist die grafische Anzeige eines solchen Verlaufs.

`restoreOnStartup` bedeutet, gespeicherte Zustände beim Start wiederherzustellen. Es ist nicht erforderlich, nur um ein Diagramm zu zeichnen.

[Messwerte aufzeichnen](messwerte.md) · [Persistence-Grundlagen](https://www.openhab.org/docs/configuration/persistence.html) · [RRD4J](https://www.openhab.org/addons/persistence/rrd4j/)

## Cron

Ein Cron-Ausdruck beschreibt wiederkehrende Zeitpunkte. `0 * * * * ?` bedeutet in den gezeigten openHAB-Beispielen: zu Sekunde 0 jeder Minute. Die Schreibweise hat hier ein Sekundenfeld und unterscheidet sich deshalb von vielen Linux-Cron-Beispielen.

[Cron-Auslöser in openHAB-Regeln](https://www.openhab.org/docs/configuration/rules-dsl.html)

## Platzhalter

Ein Platzhalter ist ein Beispielwert, den du anpassen musst. `192.0.2.20` und `REPLACE_LOCALLY` sind keine funktionierenden Zugangsdaten für deine Anlage. Ersetze sie lokal durch die Adresse und Zugangsdaten deines eigenen Systems.

[Mit dem Tasmota-Beispiel beginnen](mqtt-tasmota.md)

[Zurück zu allen Anleitungen](README.md)
