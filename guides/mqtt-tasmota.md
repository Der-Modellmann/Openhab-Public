# openHAB 5: Tasmota über MQTT schalten

**Ziel:** Ein einzelnes Tasmota-Relais in openHAB schalten und den vom Gerät gemeldeten Zustand zurücklesen. Dieses reduzierte Beispiel stammt aus dem [umfangreicheren Tasmota-Thing](../things/UpSonoff1.things).

## Voraussetzungen

- Eine laufende openHAB-5-Installation mit [MQTT-Binding](begriffe.md#add-on-und-binding).
- Ein erreichbarer [MQTT-Broker](begriffe.md#mqtt-broker) und ein bereits damit verbundenes [Tasmota-Gerät](begriffe.md#tasmota-und-fulltopic).
- Ein einzelnes Relais; bei mehreren Relais können andere [Topics](begriffe.md#topic-und-payload) wie POWER1 nötig sein.
- Tasmota-Topic `demo_light` und FullTopic `%prefix%/%topic%/`. Bei abweichender Konfiguration alle Topics entsprechend ändern.

## 1. Broker und Thing

Datei `conf/things/demo_tasmota.things` auf deinem openHAB-System:

```java
Bridge mqtt:broker:demo "Demo MQTT broker" [
    host="192.0.2.20",
    secure=false,
    username="REPLACE_LOCALLY",
    password="REPLACE_LOCALLY"
] {
    Thing topic demo_light "Tasmota demo light" [
        availabilityTopic="tele/demo_light/LWT",
        payloadAvailable="Online",
        payloadNotAvailable="Offline"
    ] {
        Channels:
            Type switch : power [
                stateTopic="stat/demo_light/POWER",
                commandTopic="cmnd/demo_light/POWER",
                on="ON",
                off="OFF"
            ]
    }
}
```

Die [Beispieladresse](begriffe.md#platzhalter) durch deinen Broker ersetzen und dessen Zugangsdaten lokal eintragen. Das Beispiel nimmt eine unverschlüsselte lokale Broker-Verbindung an; bei [TLS](begriffe.md#tls) müssen die Broker-Einstellungen angepasst werden. Besteht schon eine [Broker-Bridge](begriffe.md#bridge), nur das [Thing](begriffe.md#thing) dort ergänzen und den [Channel-Link](begriffe.md#channel) unten an deren [UID](begriffe.md#uid) anpassen.

## 2. Item

Datei `conf/items/demo_tasmota.items`:

```java
Switch Demo_Tasmota_Light "Tasmota demo light" {
    channel="mqtt:topic:demo:demo_light:power",
    autoupdate="false"
}
```

Das [Item](begriffe.md#item) enthält keine fremden Gruppen oder Sprachassistenten-Metadaten. Mit deaktiviertem [Autoupdate](begriffe.md#autoupdate) stammt die angezeigte Rückmeldung vom Gerät.

## 3. Prüfen

1. Broker-Thing und Geräte-Thing müssen ONLINE sein.
2. Das Item in der [MainUI](begriffe.md#mainui) öffnen und ON/OFF senden.
3. Mit einem [MQTT-Client](begriffe.md#mqtt-client) kontrollieren: Befehl auf `cmnd/demo_light/POWER`, Rückmeldung auf `stat/demo_light/POWER`.
4. Bleibt der Zustand [NULL](begriffe.md#null-und-undef), in der Tasmota-Konsole `Power` abfragen und Topics prüfen. Ein gesendeter Befehl allein belegt noch keine erfolgreiche Schaltung.

**Häufige Ursachen:** falsches FullTopic, ein anderes Relais-Topic, Broker-Zugangsdaten oder ein Channel-Link mit abweichender UID.

## English

Minimal file-based example for one Tasmota relay: replace the broker address and credentials, match the device Topic/FullTopic, then check commands and device feedback separately. No JSONPATH or MAP transformation is needed for this reduced switch example.

**Prüfstand:** Dokumentationsbeispiel, anhand der Quellen geprüft; kein Hardwaretest im Rahmen dieser Änderung.

Quellen: [openHAB MQTT binding](https://www.openhab.org/addons/bindings/mqtt/), [Tasmota MQTT](https://tasmota.github.io/docs/MQTT/).

[Weitere Beispiele](README.md)
