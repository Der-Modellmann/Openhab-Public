# Eine Temperaturgrenze mit Hysterese

Eine einzige Schaltgrenze führt bei schwankenden Messwerten leicht zu ständigem Ein und Aus. Hier geht eine virtuelle Anzeige unter 5 °C an und erst ab 7 °C wieder aus. Dazwischen behält sie ihren Zustand.

Das Beispiel schaltet kein Gerät. Es braucht nur openHAB 5 und [Rules DSL](begriffe.md#rules-dsl).

## Testwerte und Anzeige anlegen

Datei `conf/items/guide_grenze.items`:

```java
Number Guide_Limit_Temperature "Testtemperatur [%.1f °C]"
Switch Guide_Limit_Cold "Untertemperatur"
```

Das [Number-Item](begriffe.md#item) enthält hier einen nackten Celsiuswert. Für ein reales `Number:Temperature`-Item ist eine Einheitenumrechnung nötig; dessen Zustand nicht unverändert in dieses Beispiel einsetzen.

## Die Regel

In `conf/rules/guide_grenze.rules`:

```java
rule "Guide Temperaturgrenze"
when
    Item Guide_Limit_Temperature received update
then
    val current = Guide_Limit_Temperature.state
    if (!(current instanceof Number)) {
        logWarn("guide.grenze", "Keine Temperatur: {}", current)
        return
    }

    val temperature = (current as Number).doubleValue
    if (temperature < 5) {
        Guide_Limit_Cold.postUpdate(ON)
    } else if (temperature >= 7) {
        Guide_Limit_Cold.postUpdate(OFF)
    }
end
```

[`received update`](begriffe.md#befehl-und-update) reagiert auch, wenn derselbe Wert nochmals ankommt. Die Regel setzt nur einen Zustand mit [`postUpdate`](begriffe.md#befehl-und-update).

## Ohne Sensor testen

Ergänze in einem [Frame](begriffe.md#basic-ui-und-sitemap) deiner [Sitemap](bedienseite.md):

```java
Switch item=Guide_Limit_Temperature mappings=[4="4 °C", 6="6 °C", 7="7 °C"]
Text item=Guide_Limit_Cold
```

Die Buttons senden Zahlen an das virtuelle Item. Sein normales [Autoupdate](begriffe.md#autoupdate) übernimmt sie als Zustand.

| Eingabe nacheinander | Anzeige |
| --- | --- |
| 7 °C | OFF |
| 4 °C | ON |
| 6 °C | bleibt ON |
| 7 °C | OFF |
| 6 °C | bleibt OFF |

Beginne mit 7 °C. Beim ersten Wert innerhalb der Zwischenzone bleibt die Anzeige sonst noch [NULL](begriffe.md#null-und-undef): Es gab noch keine Entscheidung.

Bei NULL oder UNDEF wird die bisherige Anzeige absichtlich nicht verändert. Für eine echte Anlage muss man zusätzlich festlegen, wie veraltete oder fehlende Messwerte behandelt werden. Diese Übung allein ist kein vollständiger Frostschutz.

Weiter geht es mit [Messwerte aufzeichnen](messwerte.md). Im Repository nutzt der [Außentemperaturalarm](../rules/Aussentemperatur_Alarm.rules) bereits ein Temperatur-Item mit Einheit.

Quelle: [Rules DSL](https://www.openhab.org/docs/configuration/rules-dsl.html), [Einheiten](https://www.openhab.org/docs/concepts/units-of-measurement.html).
