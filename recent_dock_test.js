// recent_dock_test.js v1 - test enabling iPad-style recent apps in the Duo dock.
// One-shot via Cyanide QuickLoader: reads the floating-dock suggestions model,
// tries its _setRecentsEnabled:YES, then reports state in an on-screen alert.
// Reversible with a respring (in-memory only).
(function () {
    "use strict";
    function say(m) { try { log("[DockRecent] " + String(m)); } catch (e) {} }
    function cls(n) { try { return r_class(n); } catch (e) { return 0; } }
    function isPtr(v) { return v !== null && v !== undefined && v !== 0 && v !== "0" && v !== "0x0"; }
    function ns(s) { try { return r_nsstr(String(s)); } catch (e) { return 0; } }
    function msgM(obj, sel, a1, a2, a3, a4) { if (!isPtr(obj)) return 0; try { return r_msg2_main(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; } }
    function responds(obj, sel) { if (!isPtr(obj)) return false; try { return typeof r_responds === "function" ? r_responds(obj, sel) != 0 : false; } catch (e) { return false; } }
    function intVal(v) { if (typeof v === "string") { var n = parseInt(v, 16); return isFinite(n) ? (n | 0) : 0; } var m = Number(v); return isFinite(m) ? (m | 0) : 0; }
    function objcStr(p, max) {
        if (!isPtr(p)) return "";
        var len = intVal(msgM(p, "length"));
        if (!(len > 0)) return "";
        var n = Math.min(len, max || 120), out = "";
        for (var i = 0; i < n; i++) out += String.fromCharCode(intVal(msgM(p, "characterAtIndex:", i)) & 0xffff);
        return out;
    }
    function classOf(o) { var c = msgM(o, "class"); return isPtr(c) ? objcStr(msgM(c, "description"), 100) : "nil"; }
    function countOf(a) { return isPtr(a) ? intVal(msgM(a, "count")) : -1; }
    function try0(o, s) { return (isPtr(o) && responds(o, s)) ? msgM(o, s) : 0; }
    function vis(lv) { if (!isPtr(lv)) return -1; var v = try0(lv, "visibleIcons"); if (isPtr(v)) return countOf(v); v = try0(lv, "icons"); return isPtr(v) ? countOf(v) : -2; }
    function showAlert(title, text) {
        try {
            var alertCls = cls("UIAlertController");
            if (!isPtr(alertCls)) return false;
            var alert = msgM(alertCls, "alertControllerWithTitle:message:preferredStyle:", ns(title), ns(text), 1);
            if (!isPtr(alert)) return false;
            var actionCls = cls("UIAlertAction");
            if (isPtr(actionCls)) {
                var ok = msgM(actionCls, "actionWithTitle:style:handler:", ns("OK"), 0, 0);
                if (isPtr(ok)) msgM(alert, "addAction:", ok);
            }
            var app = msgM(cls("UIApplication"), "sharedApplication");
            var win = msgM(app, "keyWindow");
            var vc = isPtr(win) ? msgM(win, "rootViewController") : 0;
            for (var k = 0; k < 5 && isPtr(vc); k++) { var pv = msgM(vc, "presentedViewController"); if (!isPtr(pv)) break; vc = pv; }
            if (!isPtr(vc) && isPtr(app)) {
                var arr = msgM(app, "windows");
                var n = isPtr(arr) ? intVal(msgM(arr, "count")) : 0;
                for (var wi = 0; wi < n && !isPtr(vc); wi++) {
                    var w = msgM(arr, "objectAtIndex:", wi);
                    if (isPtr(w) && intVal(msgM(w, "isHidden")) === 0) vc = msgM(w, "rootViewController");
                }
            }
            if (!isPtr(vc)) return false;
            msgM(vc, "presentViewController:animated:completion:", alert, 1, 0);
            return true;
        } catch (e) { say("alert error " + e); return false; }
    }

    var iconCtrl = msgM(cls("SBIconController"), "sharedInstance");
    var mgr = try0(iconCtrl, "iconManager");
    var fdc = try0(mgr, "floatingDockViewController");
    if (!isPtr(fdc)) fdc = try0(mgr, "floatingDockController");
    if (!isPtr(fdc)) fdc = try0(iconCtrl, "floatingDockViewController");
    var svc = try0(fdc, "suggestionsViewController");
    var sm = try0(svc, "suggestionsModel");
    var fdv = try0(fdc, "dockView");
    if (!isPtr(fdv)) fdv = try0(fdc, "floatingDockView");
    var rils = try0(fdc, "recentIconListView");
    if (!isPtr(rils)) rils = try0(fdv, "recentIconListView");
    if (!isPtr(rils) && isPtr(svc)) rils = try0(svc, "recentIconListView");

    var L = [];
    L.push("fdc=" + classOf(fdc));
    L.push("svc=" + classOf(svc) + " sm=" + classOf(sm));
    L.push("svc maxNumberOfIcons=" + intVal(try0(svc, "maxNumberOfIcons")) + " numberOfRecents=" + intVal(try0(svc, "numberOfRecents")) + " maxRec=" + intVal(try0(svc, "maximumNumberOfRecents")));
    L.push("sm resp _setRecentsEnabled=" + (responds(sm, "_setRecentsEnabled:") ? 1 : 0) + " recentsEnabled=" + (responds(sm, "recentsEnabled") ? intVal(msgM(sm, "recentsEnabled")) : "x") + " setRecentsEnabled=" + (responds(sm, "setRecentsEnabled:") ? 1 : 0) + " _shouldProcessAppSuggestion=" + (responds(sm, "_shouldProcessAppSuggestion:") ? 1 : 0));
    L.push("before: recentListVisible=" + vis(rils) + " svcNumRecents=" + intVal(try0(svc, "numberOfRecents")));

    // Try to enable recents on the suggestions model
    var tried = "none";
    if (responds(sm, "_setRecentsEnabled:")) { msgM(sm, "_setRecentsEnabled:", 1); tried = "_setRecentsEnabled:1"; }
    else if (responds(sm, "setRecentsEnabled:")) { msgM(sm, "setRecentsEnabled:", 1); tried = "setRecentsEnabled:1"; }
    L.push("tried=" + tried);
    if (responds(sm, "recentsEnabled")) L.push("after sm.recentsEnabled=" + intVal(msgM(sm, "recentsEnabled")));
    var rils2 = try0(fdc, "recentIconListView"); if (!isPtr(rils2)) rils2 = try0(fdv, "recentIconListView");
    L.push("after: recentListVisible=" + vis(rils2) + " svcNumRecents=" + intVal(try0(svc, "numberOfRecents")));
    // Try asking the suggestions VC to refresh if it supports common reloads
    var reloadSels = ["reload", "_updateVisibleIcons", "updateVisibleIcons", "_updateSuggestions", "reloadData"];
    var rs = [];
    for (var i = 0; i < reloadSels.length; i++) rs.push(reloadSels[i] + "=" + (responds(svc, reloadSels[i]) ? 1 : 0));
    L.push("svc refresh " + rs.join(" "));

    for (var li = 0; li < L.length; li++) say("S" + (li + 1) + " " + L[li]);
    showAlert("Recent Dock Test", L.join("\n"));
    say("DONE");
})();
