# Erkennen, ob ein MQTT-Gerät erreichbar ist

Ein alter Temperaturwert kann noch in openHAB stehen, obwohl der Sensor längst offline ist. Deshalb lohnt sich ein eigener Blick auf die Erreichbarkeit.

Die [Tasmota-Anleitung](mqtt-tasmota.md) enthält bereits ein [Availability-Topic](begriffe.md#topic-und-payload) am [Thing](begriffe.md#thing). Dieses Tutorial zeigt, wie du die zugrunde liegende Nachricht zusätzlich als Text sichtbar machst.

## LWT-Nachrichten ansehen

Abonniere im [MQTT-Client](begriffe.md#mqtt-client) `tele/demo_light/LWT`. Bei der angenommenen Tasmota-Konfiguration heißen die Nachrichten `Online` und `Offline`. Topic und Großschreibung müssen zum Gerät passen.

Bei einem unerwarteten Verbindungsabbruch veröffentlicht der [Broker](begriffe.md#mqtt-broker) den vorher vereinbarten [Last Will](begriffe.md#lwt-und-keepalive). Das passiert nicht zwingend sofort: Die Erkennung hängt unter anderem vom MQTT-Keepalive ab.

## Einen Lesekanal ergänzen

Öffne die Things-Datei aus der Tasmota-Anleitung. Ergänze **innerhalb ihres bestehenden Geräte-Things unter [Channels](begriffe.md#channel)**:

```java
Type string : availability [
    stateTopic="tele/demo_light/LWT"
]
```

Die vorhandenen Einstellungen bleiben:

```text
availabilityTopic="tele/demo_light/LWT"
payloadAvailable="Online"
payloadNotAvailable="Offline"
```

Dieser zweite Ausschnitt ist eine Erinnerung an die Thing-Parameter, keine zusätzliche Things-Datei.

## Ein Item dafür anlegen

In `conf/items/guide_erreichbarkeit.items`:

```java
String Guide_Device_Availability "MQTT-Gerät [%s]" {
    channel="mqtt:topic:demo:demo_light:availability"
}
```

Mit `Text item=Guide_Device_Availability` lässt sich der Text auf der [Test-Sitemap](bedienseite.md) anzeigen.

## Einen Ausfall prüfen

1. Kontrolliere zunächst **Online** im MQTT-Client und [Item](begriffe.md#item).
2. Trenne nur dein Testgerät vom Netzwerk oder Strom.
3. Warte auf die Erkennung durch den Broker. Danach sollten Nachricht und Thing-Status den Ausfall zeigen.
4. Verbinde das Gerät wieder. Prüfe, ob **Online** zurückkommt.

Eine [retained](begriffe.md#retained) Nachricht kann direkt beim Abonnieren erscheinen. Sie ist kein Beweis, dass gerade ein neuer Sensorwert angekommen ist. Ebenso bedeutet **Online** nicht automatisch, dass ein einzelner Temperatursensor brauchbare Werte liefert.

Wenn das Item leer bleibt, schaue nach, ob überhaupt eine LWT-Nachricht für genau dieses Topic existiert. Erfinde keine Offline-Nachricht auf einem produktiven Topic, um den Fehler zu überdecken.

Quellen: [MQTT-Binding](https://www.openhab.org/addons/bindings/mqtt/), [Tasmota MQTT](https://tasmota.github.io/docs/MQTT/).
