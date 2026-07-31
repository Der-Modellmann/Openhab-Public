// ============================================================================
// Datei      : state.js
// Bereich    : transform
// Zweck      : Transformationsskript
// Stand      : 2026-03-16
// ============================================================================

(function(x){

    var result = "";
 
    var json = JSON.parse(x);  
    if (json.state) 
    {
        result="ON";
    } 
    else 
    {
        result="OFF";
    }
    return result;
    
})(input)