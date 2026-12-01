# Einen Messwert aufzeichnen und als Verlauf anzeigen

Ein aktueller Zustand beantwortet nicht, was vor einer Stunde passiert ist. Für einen einfachen Zahlenverlauf verwenden wir [RRD4J](begriffe.md#persistence-und-rrd4j) und zunächst einen Testwert.

Benötigt werden **RRD4J Persistence** und für die hier gezeigte Anzeige **[Basic UI](begriffe.md#basic-ui-und-sitemap)**. RRD4J ist für solche Zeitreihen geeignet; für Texte und ein exaktes Ereignisarchiv wählt man einen anderen Dienst.

## Einen Testwert anlegen

In `conf/items/guide_verlauf.items`:

```java
Number Guide_History_Temperature "Testtemperatur [%.1f °C]"
```

Der Wert ist bewusst nicht mit einem Sensor verbunden. Du stellst ihn später selbst ein.

## Das Speichern einschalten

Falls noch keine `conf/persistence/rrd4j.persist` existiert, lege sie so an:

```java
Strategies {
    everyMinute : "0 * * * * ?"
}

Items {
    Guide_History_Temperature : strategy = everyChange, everyMinute
}
```

**Eine vorhandene Datei nicht ersetzen.** Ergänze dort den Item-Eintrag im bestehenden Items-Block. Gibt es `everyMinute` schon, verwendest du die vorhandene Definition. Eine globale Regel mit `*` kann das [Item](begriffe.md#item) bereits einschließen.

Die minütliche Strategie sorgt auch bei gleichbleibendem Wert für regelmäßige Daten. Es wird kein [`restoreOnStartup`](begriffe.md#persistence-und-rrd4j) benötigt, um nur einen Verlauf anzusehen.

## Die Testseite erweitern

In einen Frame der [Sitemap](bedienseite.md):

```java
Setpoint item=Guide_History_Temperature minValue=0 maxValue=35 step=1
Chart item=Guide_History_Temperature period=D service="rrd4j" refresh=60000
```

Setze zum Beispiel 18, warte einige Minuten, stelle auf 23 und später auf 20. Nach mehreren Speicherpunkten sollte ein Verlauf sichtbar werden. Für den ersten kurzen Versuch kann eine Tagesansicht noch recht leer aussehen.

## Wenn die Linie fehlt

- Hat das Item überhaupt einen Zahlenzustand? [NULL](begriffe.md#null-und-undef) liefert keinen brauchbaren Messpunkt.
- Ist RRD4J installiert und die Persistenzdatei ohne Fehler geladen?
- Wurde nach dem ersten Wert mindestens ein Speicherintervall abgewartet?
- Verwendet die Anzeige ausdrücklich den Dienst `rrd4j`?

Erwarte keine unbegrenzte Rohdatenhistorie. RRD4J verdichtet ältere Werte. Kurze Spitzen sind deshalb in älteren Zeitabschnitten möglicherweise nicht mehr einzeln sichtbar.

Das Repository hat bereits eine [RRD4J-Konfiguration](../persistence/rrd4j.persist), die viele Items einschließt. Für einen echten Sensor kannst du nach erfolgreichem Test dessen Namen in Persistenz und Chart einsetzen.

Quellen: [RRD4J](https://www.openhab.org/addons/persistence/rrd4j/), [Sitemap-Diagramme](https://www.openhab.org/docs/ui/sitemaps.html).
