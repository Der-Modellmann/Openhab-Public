# Anleitungen für openHAB 5

Die Sammlung beginnt mit virtuellen Items und führt zu Geräteanbindungen, Regeln und Messwertverläufen. Wähle ein Thema aus; notwendige Vorarbeiten sind in jeder Anleitung verlinkt.

**[Anleitungen auf der Website lesen](https://der-modellmann.github.io/Openhab-Public/guides/index.html)**

**Ein Wort ist neu? [Begriffe einfach erklärt](begriffe.md)** – kurze Erklärungen auf Deutsch und Links zum Weiterlesen.

## Einstieg

- [Das erste Item und eine kleine Regel](erste-schritte.md) – Mit einer virtuellen Lampe beginnen und Befehle von Zuständen unterscheiden.
- [Eine kleine Bedienseite mit einer Sitemap](bedienseite.md) – Schalter und Rückmeldungen in Basic UI anzeigen.

## Geräte anbinden

- [Tasmota über MQTT schalten](mqtt-tasmota.md) – Ein Relais verbinden und die tatsächliche Rückmeldung auswerten.
- [Temperatur und Luftfeuchtigkeit aus MQTT lesen](mqtt-sensor.md) – Aus einer JSON-Nachricht zwei Zahlen für openHAB gewinnen.
- [Erkennen, ob ein MQTT-Gerät erreichbar ist](mqtt-erreichbarkeit.md) – LWT-Nachrichten ansehen und den Gerätestatus sichtbar machen.
- [WLED-Farbe und Helligkeit steuern](wled.md) – Ein LED-Segment mit zwei Items bedienen.

## Automatisieren

- [Eine Temperaturgrenze mit Hysterese](schwellwert.md) – Zwei Grenzen verhindern ständiges Ein- und Ausschalten.
- [Einen Schalter nach 30 Sekunden ausschalten](automatisch-aus.md) – Einen einfachen Nachlauf mit der Expire-Funktion einrichten.
- [Bei Sonnenuntergang eine Testlampe einschalten](sonnenuntergang.md) – Astro-Zeiten anzeigen und auf Sonnenereignisse reagieren.
- [Die erste JavaScript-Regel](javascript-regel.md) – Eine Regel aus einer Datei laden und Befehle auswerten.

## Verlauf und Fehlersuche

- [Einen Messwert aufzeichnen und als Verlauf anzeigen](messwerte.md) – Mit RRD4J erste Speicherpunkte sammeln und ein Diagramm anzeigen.
- [Wenn ein Beispiel nicht funktioniert](fehlersuche.md) – Verbindung, Channel, Item, Regel und Anzeige nacheinander prüfen.

## Vor dem Ausprobieren

Alle Pfade mit `conf/` beziehen sich auf den Konfigurationsordner deiner eigenen openHAB-Installation. Die meisten Übungen verwenden virtuelle Items. Gerätebeispiele benötigen die jeweils genannten Bindings und lokale Anpassungen.

Die Texte und Schnittstellen wurden anhand der verlinkten Dokumentation geprüft. Eine vollständige Laufzeitprüfung der Beispiele in einer separaten openHAB-Installation steht aus. Die Anleitungen enthalten Prüfschritte, mit denen du das Verhalten selbst kontrollieren kannst.

## English

Twelve German tutorials cover virtual Items, Basic UI, MQTT/Tasmota, JSON sensor messages, availability, WLED, hysteresis, automatic switch-off, Astro, JavaScript, RRD4J and troubleshooting. See each tutorial for prerequisites and validation steps.

## Explore the existing configuration / Vorhandene Konfiguration erkunden

| Use case | Files | What to adapt |
| --- | --- | --- |
| MQTT/Tasmota device with diagnostics | [Thing](../things/UpSonoff1.things), [Items](../items/UpSonoff1.items) | Broker UID, device topics, transformations and Item groups; the tutorial above deliberately omits these extra dependencies. |
| WLED segments | [Thing](../things/WLED_Werkstatt_Stufe_RGB.things), [Items](../items/WLED_Werkstattstufe_RGB.items) | Device address, segment numbers and channels supported by your installed binding. |
| Solar forecasting | [Thing](../things/forecastsolar.things), [Items](../items/forecastsolar.items), [rules](../rules/forecastsolar.rules) | Local installation details, binding configuration and referenced Items. |
| SMA / Modbus | [Things](../things/SMA.things), [Items](../items/sma.items), [rules](../rules/sma.rules) | Device-specific registers, addresses, units and dependencies. Review write channels before enabling any controls. |
| Cellar ventilation recommendation | [JavaScript](../automation/js/keller_lueftung_text.js) | Four sensor Item names, output Item, local REST access and update timestamps. |
| Google TV dashboard | [Existing setup guide](../html/google-tv-dashboard/README.md) | Follow the component's own instructions and local service requirements. |

## Adapt one example

1. Read its Things, Items and rules together. Search referenced Item names before copying a rule.
2. Install the required bindings; JavaScript files also need the appropriate scripting add-on.
3. Replace example addresses and credentials locally. Keep existing UIDs consistent across Things and Items.
4. Add one device and check its Thing status, Item state and logs.
5. Enable dependent rules only after the input states are correct.

The cellar recommendation, for example, expects temperature values in Celsius, humidity values in percent and sensor updates within 15 minutes. Its assumed wall temperature is an estimate, not a measured surface temperature.

## Questions and improvements

[Open an issue](https://github.com/Der-Modellmann/Openhab-Public/issues) with the example path, openHAB/binding version, expected result and relevant log excerpt. Remove credentials and private details. German and English reports are welcome.

[Back to the project overview](../README.md)
