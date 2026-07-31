// ============================================================================
// Datei      : openhabdimmer2zigbeebridge.js
// Bereich    : transform
// Zweck      : Transformationsskript
// Stand      : 2026-03-16
// ============================================================================

(function(i) {
    return input  == 0 
                 ? "{ \"state\":\"OFF\"  }" 
                 : "{ \"state\":\"ON\" ,  \"brightness_percent\": " + input + " }";
})(input)