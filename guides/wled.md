# openHAB 5: WLED-Farbe und Helligkeit steuern

**Ziel:** Ein [WLED-Segment](begriffe.md#wled-segment-und-preset) über das [WLED-Binding](begriffe.md#add-on-und-binding) bedienen. Das Beispiel reduziert die vorhandene [Thing-Konfiguration](../things/WLED_Werkstatt_Stufe_RGB.things) und [Items](../items/WLED_Werkstattstufe_RGB.items) auf zwei Bedienelemente.

## Voraussetzungen

Eine laufende openHAB-5-Installation mit WLED-Binding und ein aus dem openHAB-Netz erreichbares WLED-Gerät. Segment 0 muss auf dem Gerät vorhanden sein. Bereits automatisch angelegte [Things](begriffe.md#thing) können ebenfalls verwendet werden; dann die tatsächlichen [Channel-UIDs](begriffe.md#channel) im Item-Link einsetzen und keine doppelten Things anlegen.

## 1. Thing anlegen

Datei `conf/things/demo_wled.things`:

```java
Bridge wled:json:demo "Demo WLED" [
    address="http://192.0.2.30:80"
] {
    Thing segment segment0 "Demo segment 0" [
        segmentIndex=0
    ]
}
```

Die [Beispieladresse](begriffe.md#platzhalter) durch die lokale Adresse deines WLED-Geräts ersetzen.

## 2. Items verbinden

Datei `conf/items/demo_wled.items`:

```java
Color Demo_WLED_Color "WLED colour" {
    channel="wled:segment:demo:segment0:masterControls"
}
Dimmer Demo_WLED_Brightness "WLED brightness [%d %%]" {
    channel="wled:segment:demo:segment0:segmentBrightness"
}
```

## 3. Ergebnis prüfen

1. In der [MainUI](begriffe.md#mainui) den Status von [Bridge](begriffe.md#bridge) und Segment prüfen.
2. Die beiden [Items](begriffe.md#item) öffnen, Helligkeit verändern und eine Farbe wählen.
3. Kontrollieren, ob sich das richtige Segment verändert und der Zustand zurückgemeldet wird.
4. Falls das Gerät unerreichbar ist: WLED-Weboberfläche aus dem openHAB-Netz prüfen. Bei fehlender Steuerung Channel-UID und Segmentindex vergleichen.

Das Beispiel braucht keine [DSL-Regel](begriffe.md#rules-dsl) und keine zusätzlichen Gruppen. Für Effekte, Paletten und Presets zuerst die Channel-Typen deiner Binding-Version prüfen; die umfassendere Konfiguration enthält zusätzliche, versionsabhängige Items.

## English

Minimal colour and brightness controls for one WLED segment. Replace the address, verify segment 0 exists and keep the Thing UID consistent with both Item links. Start here before adding effects or custom rules.

**Prüfstand:** Dokumentationsbeispiel, anhand der Quellen geprüft; kein Hardwaretest im Rahmen dieser Änderung.

Quelle: [openHAB WLED binding](https://www.openhab.org/addons/bindings/wled/).

[Weitere Beispiele](README.md)
