# Bei Sonnenuntergang eine Testlampe einschalten

Das [Astro-Binding](begriffe.md#add-on-und-binding) berechnet Sonnenaufgang und Sonnenuntergang für einen Standort. Hier reagiert eine virtuelle Lampe auf diese Ereignisse.

Du brauchst openHAB 5 und das **Astro-Binding**. Ein echtes Licht wird noch nicht verbunden.

## Standort und Thing

Datei `conf/things/guide_astro.things`:

```java
Thing astro:sun:guide "Sonne am Teststandort" [
    geolocation="52.5200,13.4050",
    interval=60
]
```

Die Koordinaten zeigen beispielhaft auf Berlin. Ersetze sie lokal durch deinen Standort, wenn du die tatsächlichen Zeiten brauchst. Private Koordinaten nicht ins öffentliche Repository übernehmen.

Dieses [Thing](begriffe.md#thing) heißt `astro:sun:guide`. Ein vorhandenes Thing wie `astro:sun:local` kannst du stattdessen nutzen; dann müssen alle folgenden Links und [Trigger](begriffe.md#trigger) dazu passen.

## Zeiten und Lampe

Datei `conf/items/guide_astro.items`:

```java
DateTime Guide_Sunrise "Aufgang [%1$tH:%1$tM]" {
    channel="astro:sun:guide:rise#start"
}
DateTime Guide_Sunset "Untergang [%1$tH:%1$tM]" {
    channel="astro:sun:guide:set#start"
}
Switch Guide_Astro_Light "Astro-Testlampe"
```

## Auf die Ereignisse reagieren

Datei `conf/rules/guide_astro.rules`:

```java
rule "Guide Sonnenuntergang"
when
    Channel "astro:sun:guide:set#event" triggered START
then
    Guide_Astro_Light.sendCommand(ON)
    logInfo("guide.astro", "Sonnenuntergang: Testlampe an")
end

rule "Guide Sonnenaufgang"
when
    Channel "astro:sun:guide:rise#event" triggered START
then
    Guide_Astro_Light.sendCommand(OFF)
    logInfo("guide.astro", "Sonnenaufgang: Testlampe aus")
end
```

Der [Channel](begriffe.md#channel) `set#start` liefert eine Uhrzeit. `set#event` liefert das Ereignis für den Regeltrigger. Diese beiden Aufgaben nicht verwechseln.

## Das Ergebnis prüfen

Zeige die beiden [DateTime-Items](begriffe.md#item) als Text und die Lampe als Schalter auf deiner [Sitemap](bedienseite.md) an. Kontrolliere zuerst, ob Datum und Zeiten zum Standort und zur Zeitzone deines Systems passen.

Beim nächsten Sonnenuntergang muss die Lampe ON werden und ein Eintrag mit `guide.astro` erscheinen; beim Aufgang entsprechend OFF. Das manuelle Schalten prüft nur das Item, nicht den Astro-Trigger.

Die Regeln holen vergangene Ereignisse nicht nach. Wenn du sie am Abend erst nach Sonnenuntergang anlegst oder openHAB neu startest, wird die Lampe dadurch nicht sofort eingeschaltet. Eine Wiederherstellung des gewünschten Zustands wäre ein zusätzlicher Schritt.

Im Repository findest du weitere [Astro-Items](../items/Astro.items).

Quelle: [Astro-Binding](https://www.openhab.org/addons/bindings/astro/).
