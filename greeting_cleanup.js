// greeting_cleanup.js
// Removes the WKWebView greeting (tag 0x47445756) and the old UILabel greeting
// (tag 0x47444556) from every Home Screen window. One-shot; no timers.
(function () {
    "use strict";
    var TAGS = [0x47445757, 0x47445756, 0x47444556];
    function say(m) { try { log(String(m)); } catch (e) {} }
    function cls(n) { try { return r_class(n); } catch (e) { return 0; } }
    function isPtr(v) { return v !== null && v !== undefined && v !== 0 && v !== "0" && v !== "0x0"; }
    function msg(obj, sel, a1, a2, a3, a4) { if (!isPtr(obj)) return 0; try { return r_msg2(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; } }
    function msgM(obj, sel, a1, a2, a3, a4) { if (!isPtr(obj)) return 0; try { return r_msg2_main(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; } }
    function intVal(v) { if (typeof v === "string") { var n = parseInt(v, 16); return isFinite(n) ? (n | 0) : 0; } var m = Number(v); return isFinite(m) ? (m | 0) : 0; }
    var homeCls = cls("SBHomeScreenWindow");
    var app = msgM(cls("UIApplication"), "sharedApplication");
    var wins = msgM(app, "windows");
    var cnt = isPtr(wins) ? intVal(msgM(wins, "count")) : 0;
    var removed = 0, seen = 0;
    for (var wi = 0; wi < cnt; wi++) {
        var w = msgM(wins, "objectAtIndex:", wi);
        if (!isPtr(w)) continue;
        if (isPtr(homeCls) && intVal(msgM(w, "isKindOfClass:", homeCls)) === 0) continue;
        seen++;
        for (var ti = 0; ti < TAGS.length; ti++) {
            var v = msgM(w, "viewWithTag:", TAGS[ti]);
            if (isPtr(v)) { msgM(v, "removeFromSuperview"); removed++; }
        }
    }
    say("[GreetingCleanup] homeWindows=" + seen + " removed=" + removed);
})();
