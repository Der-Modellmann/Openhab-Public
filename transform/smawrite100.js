// ============================================================================
// Datei      : smawrite100.js
// Bereich    : transform
// Zweck      : Schreib-Transformation fuer SMA FIX2-Werte
// Stand      : 2026-06-22
// ============================================================================

(function(i) {
    var value = parseFloat(i);
    if (isNaN(value)) {
        return "0";
    }
    return String(Math.round(value * 100));
})(input)
