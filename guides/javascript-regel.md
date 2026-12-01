# Die erste JavaScript-Regel

Du schaltest ein virtuelles [Item](begriffe.md#item). Ein kurzes [JavaScript](begriffe.md#javascript-scripting) schreibt dazu eine Rückmeldung. Damit lässt sich prüfen, ob das [Scripting-Add-on](begriffe.md#add-on-und-binding) Dateien lädt und auf Befehle reagiert.

Du brauchst openHAB 5 und das Add-on **JavaScript Scripting**. Gemeint ist die aktuelle [GraalJS-Umgebung](begriffe.md#graaljs-und-nashorn), nicht die alte Nashorn-Erweiterung.

## Items anlegen

Datei `conf/items/guide_js.items`:

```java
Switch Guide_JS_Switch "JavaScript-Test"
String Guide_JS_Result "Ergebnis [%s]"
```

Die beiden Namen unterscheiden sich absichtlich von den Items der [ersten DSL-Regel](erste-schritte.md). So können beide Beispiele nebeneinander bestehen.

## Das Script speichern

Lege `conf/automation/js/guide_first_rule.js` an:

```javascript
const { rules, triggers, items } = require('openhab');

rules.JSRule({
  name: 'Guide JavaScript Test',
  description: 'Schreibt die Rückmeldung zu einem Testschalter.',
  triggers: [
    triggers.ItemCommandTrigger('Guide_JS_Switch')
  ],
  execute: (event) => {
    const command = String(event.receivedCommand);
    const message = command === 'ON' ? 'Test ist an' : 'Test ist aus';
    items.getItem('Guide_JS_Result').postUpdate(message);
    console.info('Guide JavaScript: ' + command);
  }
});
```

Das Add-on lädt JavaScript-Dateien aus diesem Ordner. Der Code registriert eine Regel; die Funktion unter `execute` läuft erst bei einem passenden Befehl.

Verwendet wird der Befehl aus `event`, nicht der möglicherweise noch alte Zustand des Items. Bei einem [Command-Trigger](begriffe.md#trigger) kann die automatische Zustandsänderung etwas später erfolgen.

## Den Schalter bedienen

Ergänze auf deiner [Sitemap](bedienseite.md):

```java
Switch item=Guide_JS_Switch
Text item=Guide_JS_Result
```

ON soll **Test ist an**, OFF soll **Test ist aus** ergeben. In `openhab.log` erscheint außerdem die Nachricht mit dem jeweiligen Befehl.

## Wenn das Script nicht läuft

Kontrolliere zuerst die Dateiendung und den Ordner. Eine Datei unter `conf/scripts/` wird nicht auf dieselbe Weise als JavaScript-Regel registriert.

Steht im [Log](begriffe.md#log-und-syntaxfehler), dass ein Item nicht gefunden wurde, vergleiche die Namen Zeichen für Zeichen. Wurde die Datei bereits mit einem Syntaxfehler gespeichert, korrigiere und speichere sie erneut.

Führe diese Datei nicht zum Funktionstest einfach mit [Node.js](begriffe.md#nodejs) aus: `require('openhab')` gehört hier zur openHAB-Scripting-Umgebung. Eine reine JavaScript-Syntaxprüfung kann keine funktionierende openHAB-Anbindung belegen.

Weiterführende Beispiele liegen unter [automation/js](../automation/js).

Quelle: [JavaScript Scripting](https://www.openhab.org/addons/automation/jsscripting/).
