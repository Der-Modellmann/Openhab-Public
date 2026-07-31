// ============================================================================
// Datei      : switch2zigbee2mqtt.js
// Bereich    : transform
// Zweck      : Transformationsskript
// Stand      : 2026-03-16
// ============================================================================

(function(x) {
    var result = "";
    if (x == '1' || x == 'ON') {
        result="{ \"state\": \"ON\" }";
    } else {
        result="{ \"state\": \"OFF\" }";
    }
    return result;
})(input)