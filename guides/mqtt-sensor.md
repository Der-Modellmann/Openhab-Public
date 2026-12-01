# Temperatur und Luftfeuchtigkeit aus MQTT lesen

Viele [Tasmota-Sensoren](begriffe.md#tasmota-und-fulltopic) schicken mehrere Messwerte gemeinsam als [JSON](begriffe.md#json). Du liest zunächst die Nachricht und holst danach genau die benötigten Zahlen heraus.

Du brauchst das **[MQTT-Binding](begriffe.md#add-on-und-binding)**, die **[JSONPath-Transformation](begriffe.md#jsonpath)** und eine funktionierende [Broker-Bridge](begriffe.md#bridge) aus der [Tasmota-Anleitung](mqtt-tasmota.md). Diese muss `mqtt:broker:demo` heißen; andernfalls die [UID](begriffe.md#uid) im Beispiel ändern.

## Erst die Nachricht prüfen

Abonniere mit einem [MQTT-Client](begriffe.md#mqtt-client) das [Sensortopic](begriffe.md#topic-und-payload) deines Geräts. Dieses Beispiel nimmt `tele/guide_sensor/SENSOR` und folgende Nachricht an:

```json
{"HTU21":{"Temperature":21.4,"Humidity":58.2}}
```

Der Sensorname kann bei dir anders heißen, etwa `AM2301`. Maßgeblich ist die empfangene Nachricht. `$.HTU21.Temperature` passt nur zum gezeigten Aufbau.

## Das Thing anlegen

In `conf/things/guide_sensor.things`:

```java
Thing mqtt:topic:guide_sensor "Testsensor" (mqtt:broker:demo) {
    Channels:
        Type number : temperature [
            stateTopic="tele/guide_sensor/SENSOR",
            transformationPattern="JSONPATH:$.HTU21.Temperature"
        ]
        Type number : humidity [
            stateTopic="tele/guide_sensor/SENSOR",
            transformationPattern="JSONPATH:$.HTU21.Humidity"
        ]
}
```

Das [Thing](begriffe.md#thing) nutzt die bestehende Bridge. Lege dafür keine zweite Bridge mit derselben UID an.

## Zwei Items verbinden

In `conf/items/guide_sensor.items`:

```java
Number Guide_Sensor_Temperature "Temperatur [%.1f °C]" {
    channel="mqtt:topic:guide_sensor:temperature"
}
Number Guide_Sensor_Humidity "Luftfeuchte [%.1f %%]" {
    channel="mqtt:topic:guide_sensor:humidity"
}
```

Hier kommen bewusst normale [Number-Items](begriffe.md#item) zum Einsatz. Die Beschriftung rechnet keine Einheiten um: Das Gerät muss Temperatur in Celsius und Feuchte in Prozent liefern.

## Die Rückmeldung kontrollieren

Warte auf die nächste [Telemetrie-Nachricht](begriffe.md#telemetrie). Für die Beispielnachricht müssen die Zustände **21.4** und **58.2** erscheinen. In einer [Sitemap](begriffe.md#basic-ui-und-sitemap) kannst du sie mit `Text item=Guide_Sensor_Temperature` und `Text item=Guide_Sensor_Humidity` anzeigen.

Zum reinen Konfigurationstest darfst du die gezeigte JSON-Nachricht mit einem MQTT-Client auf ein eigenes Testtopic senden. Verwende dafür keine fremden oder produktiven Sensortopics. Ein solcher Test prüft die Verarbeitung, nicht den Sensor.

**Thing ONLINE, [Item](begriffe.md#item) [NULL](begriffe.md#null-und-undef)?** Prüfe zuerst Nachricht und Topic, danach JSONPath und installierte Transformation. ONLINE bestätigt hier nur die Anbindung; es garantiert keinen empfangenen Messwert.

Im Repository gibt es eine umfangreichere [Sensorkonfiguration](../things/KellerKlimaSensor.things).

Quellen: [MQTT-Binding](https://www.openhab.org/addons/bindings/mqtt/), [JSONPath](https://www.openhab.org/addons/transformations/jsonpath/).
