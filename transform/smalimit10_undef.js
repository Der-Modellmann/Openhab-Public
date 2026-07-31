// ============================================================================
// Datei      : smalimit10_undef.js
// Bereich    : transform
// Zweck      : Transformationsskript
// Stand      : 2026-03-16
// ============================================================================

(function(i) {
    if(i < 0) return "UNDEF";
    return parseFloat(i) / 10
})(input)