# Einen Schalter nach 30 Sekunden ausschalten

Für einen einfachen Nachlauf reicht oft die eingebaute [Expire-Funktion](begriffe.md#expire). Du brauchst weder eine zusätzliche Timer-Regel noch ein weiteres [Binding](begriffe.md#add-on-und-binding).

Wir verwenden einen virtuellen Schalter. So kannst du das Verhalten ausprobieren, ohne eine Lampe oder Steckdose zu schalten.

## Das Item anlegen

Datei `conf/items/guide_nachlauf.items`:

```java
Switch Guide_Timer_Light "Testlicht mit Nachlauf" {
    expire="30s,command=OFF" [ignoreStateUpdate=true]
}
```

Die Angabe bedeutet: Nach 30 Sekunden wird der Befehl OFF gesendet. Ein weiterer ON-Befehl startet die Zeit erneut. OFF beendet den Nachlauf.

`ignoreStateUpdate=true` verhindert, dass reine Zustandsmeldungen die Zeit ständig verlängern. Bei einem Gerät, das regelmäßig seinen Zustand meldet, wäre das sonst leicht zu übersehen.

## Zwei Buttons zum Testen

Ergänze in einem [Frame](begriffe.md#basic-ui-und-sitemap) der [Test-Sitemap](bedienseite.md):

```java
Switch item=Guide_Timer_Light mappings=[ON="30 Sekunden an", OFF="Aus"]
Text item=Guide_Timer_Light
```

Die beschrifteten Buttons sind hier nützlich: Du kannst auch dann nochmals ON senden, wenn der Schalter bereits an ist.

## Diese drei Fälle prüfen

1. **Einmal starten:** ON drücken. Nach ungefähr 30 Sekunden sollte der Zustand OFF sein.
2. **Verlängern:** ON drücken, 20 Sekunden warten und erneut ON drücken. Das Ausschalten sollte etwa 30 Sekunden nach dem zweiten Befehl erfolgen.
3. **Abbrechen:** ON und kurz danach OFF drücken. Das [Item](begriffe.md#item) bleibt aus.

Zum leichteren Verständnis zunächst keine andere Regel auf dieses Item reagieren lassen.

## Auf ein Gerät übertragen

Später kannst du dem Item zusätzlich den passenden [Channel-Link](begriffe.md#channel) geben. Prüfe dann, ob der OFF-Befehl tatsächlich am Gerät ankommt. Der angezeigte Zustand allein ersetzt diese Prüfung nicht; die [Tasmota-Anleitung](mqtt-tasmota.md) trennt Befehl und Rückmeldung.

Ein laufender Nachlauf ist kein dauerhaft gespeicherter Zeitplan. Verlasse dich nach Neustart oder Neuladen der Konfiguration nicht darauf, dass der Rest des Countdowns erhalten bleibt. Für längere oder wichtige Abschaltungen braucht man ein eigenes Wiederanlaufkonzept.

Wenn dein Item sofort wieder angeht, suche nach anderen Regeln oder Befehlen. Wenn es niemals ausgeht, prüfe, ob die Metadaten geladen wurden und ob ON-Befehle den Timer ständig neu starten.

Quelle: [Expire in der Item-Konfiguration](https://www.openhab.org/docs/configuration/items.html#parameter-expire).
