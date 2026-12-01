# Eine kleine Bedienseite mit einer Sitemap

Für zwei Schalter oder einen schnellen Test muss man keine große Oberfläche bauen. Eine [Sitemap](begriffe.md#basic-ui-und-sitemap) ist eine Textdatei, die Basic UI als Bedienseite anzeigt.

Voraussetzung sind die [Items](begriffe.md#item) aus [Das erste Item](erste-schritte.md) und die installierte Oberfläche **Basic UI**. Diese Seite verändert keine Geräte.

## Die Datei schreiben

Lege `conf/sitemaps/guide.sitemap` an:

```java
sitemap guide label="Meine Testseite" {
    Frame label="Erster Versuch" {
        Switch item=Guide_Test_Light
        Text item=Guide_Test_Note
    }
}
```

Dateiname und Name hinter `sitemap` müssen zusammenpassen: hier zweimal `guide`. Item-Namen werden ohne Anführungszeichen geschrieben und müssen exakt stimmen.

## Die Seite öffnen

Öffne auf deinem openHAB-Server den Pfad:

```text
/basicui/app?sitemap=guide
```

Bei einer lokalen Standardinstallation könnte die vollständige Adresse beispielsweise `http://openhab:8080/basicui/app?sitemap=guide` sein. Verwende den Hostnamen, Port und gegebenenfalls das Protokoll deiner eigenen Installation.

Du solltest einen Schalter und die Rückmeldung sehen. Nach ON beziehungsweise OFF ändert die Regel aus dem ersten Tutorial den Text. Ein leeres Textfeld vor dem ersten Befehl ist normal.

## Später ein Gerät ergänzen

Ist die [Tasmota-Anleitung](mqtt-tasmota.md) eingerichtet, ergänze im Frame:

```java
Switch item=Demo_Tasmota_Light
```

Ein Sitemap-Schalter verbindet sich nicht selbst mit [MQTT](begriffe.md#mqtt). Er bedient nur das Item; dessen [Channel-Link](begriffe.md#channel) stellt die Verbindung zum Gerät her.

## Wenn etwas fehlt

- **404 beim Öffnen:** Prüfe, ob Basic UI installiert ist und ob du die richtige Serveradresse verwendest.
- **Sitemap wird nicht gefunden:** Datei muss `guide.sitemap` heißen, nicht `guide.sitemap.txt`.
- **Unbekanntes Item:** Lade zuerst die zugehörige Items-Datei und prüfe die Großschreibung.
- **Seite bleibt alt:** Neu laden. Bei Syntaxfehlern lohnt sich der Blick in `openhab.log`.

Die Sitemap ist eine eigene Oberfläche. Eine Seite in der [MainUI](begriffe.md#mainui) wird dadurch nicht automatisch angelegt.

Quelle: [Sitemaps](https://www.openhab.org/docs/ui/sitemaps.html).
