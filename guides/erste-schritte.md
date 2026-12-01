# Das erste Item und eine kleine Regel

Ein [Item](begriffe.md#item) lässt sich auch ohne Gerät ausprobieren. Hier schaltest du eine virtuelle Lampe und siehst, wie eine Regel darauf reagiert.

Du brauchst eine laufende openHAB-5-Installation und Schreibzugriff auf deren [Konfigurationsordner](begriffe.md#konfigurationsordner). Auf openHABian liegt er normalerweise unter `/etc/openhab`; in anderen Installationen kann der Pfad abweichen. Mit [`conf/`](begriffe.md#konfigurationsordner) ist im Folgenden immer dieser Ordner gemeint.

## Zwei Items anlegen

Lege `conf/items/guide_einstieg.items` an:

```java
Switch Guide_Test_Light "Testlampe"
String Guide_Test_Note "Rückmeldung [%s]"
```

Der Name links, etwa `Guide_Test_Light`, ist die feste Kennung. Der Text in Anführungszeichen ist die Beschriftung. Die Testlampe hat keinen [Channel-Link](begriffe.md#channel) und steuert deshalb kein Gerät.

Speichere die Datei. Beide Items sollten unter **Einstellungen → Items** erscheinen. Falls sie fehlen, kontrolliere Dateiendung, Schreibrechte und `openhab.log`. Datei-Items bearbeitest du weiter in der Datei; lege dieselben Namen nicht zusätzlich in der Oberfläche an.

## Auf einen Befehl reagieren

In `conf/rules/guide_einstieg.rules` kommt:

```java
rule "Guide Testlampe Rueckmeldung"
when
    Item Guide_Test_Light received command
then
    Guide_Test_Note.postUpdate("Befehl: " + receivedCommand.toString)
    logInfo("guide.einstieg", "Testlampe bekam {}", receivedCommand)
end
```

[`received command`](begriffe.md#befehl-und-update) reagiert auf einen Befehl. [`postUpdate`](begriffe.md#befehl-und-update) trägt nur einen Zustand ein. Ein [`sendCommand`](begriffe.md#befehl-und-update) dagegen sendet einen Befehl, den ein verbundenes Gerät oder eine andere Regel auswerten kann.

## Ausprobieren

Mit der [kleinen Bedienseite](bedienseite.md) bekommst du einen Schalter für die Testlampe. Schalte ihn einmal ein und aus. Die Rückmeldung muss erst **Befehl: ON**, dann **Befehl: OFF** anzeigen. In `openhab.log` erscheinen die passenden Einträge mit `guide.einstieg`.

Wenn die Lampe schaltet, der Text aber leer bleibt, prüfe zuerst das Laden der Rules-Datei. Ein Tippfehler im Item-Namen reicht aus, damit die Regel nicht geladen wird.

## Und ein echtes Gerät?

Dafür kommen [Thing](begriffe.md#thing) und Channel dazu: Das Thing beschreibt die Anbindung, der Channel einen einzelnen Wert oder eine Funktion, das Item macht diese Funktion in openHAB nutzbar. Im [Tasmota-Beispiel](mqtt-tasmota.md) ist dieser Weg vollständig zu sehen.

Quelle: [Items](https://www.openhab.org/docs/configuration/items.html), [Rules DSL](https://www.openhab.org/docs/configuration/rules-dsl.html).
