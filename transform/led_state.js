// ============================================================================
// Datei      : led_state.js
// Bereich    : transform
// Zweck      : Transformationsskript
// Stand      : 2026-03-16
// ============================================================================

(function(x){

    var result = "";
 
    var json = JSON.parse(x);  
    if (json.led_state) 
    {
        result="ON";
    } 
    else 
    {
        result="OFF";
    }
    return result;
    
})(input)