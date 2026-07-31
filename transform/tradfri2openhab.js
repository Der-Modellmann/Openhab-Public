// ============================================================================
// Datei      : tradfri2openhab.js
// Bereich    : transform
// Zweck      : Transformationsskript
// Stand      : 2026-03-16
// ============================================================================

(function(x) {
    var result;
    var json = JSON.parse(x);
    if (json.state == 'OFF') {
        return 0;
    }    
    if (json.brightness == 254) {
        return 100;
    } 
    result = Math.round(((json.brightness / 255) * 100));
    return result;
})(input)