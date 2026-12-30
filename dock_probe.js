// dock_probe.js - READ-ONLY diagnostic for iPad-style "recent apps in dock" on
// iPhone Duo (iOS 27.1). Runs once via Cyanide QuickLoader; only reads classes,
// dock views and SpringBoard defaults and logs [DockProbe] lines. Changes nothing.
(function () {
    "use strict";
    function say(m) { try { log("[DockProbe] " + String(m)); } catch (e) {} }
    function cls(n) { try { return r_class(n); } catch (e) { return 0; } }
    function isPtr(v) { return v !== null && v !== undefined && v !== 0 && v !== "0" && v !== "0x0"; }
    function ns(s) { try { return r_nsstr(String(s)); } catch (e) { return 0; } }
    function msg(obj, sel, a1, a2, a3, a4) { if (!isPtr(obj)) return 0; try { return r_msg2(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; } }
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
    function classOf(o) { var c = msgM(o, "class"); return isPtr(c) ? objcStr(msgM(c, "description"), 90) : ""; }
    function countOf(arr) { return isPtr(arr) ? intVal(msgM(arr, "count")) : -1; }
    function try0(obj, sel) { return (isPtr(obj) && responds(obj, sel)) ? msgM(obj, sel) : 0; }
    function iconsCount(listView) {
        if (!isPtr(listView)) return "nil";
        var v = try0(listView, "visibleIcons");
        if (isPtr(v)) return "visible=" + countOf(v);
        v = try0(listView, "icons");
        if (isPtr(v)) return "icons=" + countOf(v);
        return "list=" + classOf(listView);
    }

    var result = [];
    var summary = [];
    // 1) classes
    var classes = ["SBFloatingDockController", "SBFloatingDockView", "SBFloatingDockIconListView", "SBFloatingDockSuggestionsViewController",
        "SBFloatingDockSuggestionsModel", "SBFloatingDockDefaults", "SBRecentDisplayItemsController", "SBDockView", "SBDockIconListView",
        "SBHomeScreenWindow", "SBIconController", "SBIconManager"];
    var cFound = [];
    for (var ci = 0; ci < classes.length; ci++) if (isPtr(cls(classes[ci]))) cFound.push(classes[ci]);
    say("classes: " + cFound.join(", "));
    summary.push("CLASSES=" + cFound.join(","));

    // 2) core objects
    var iconCtrl = msgM(cls("SBIconController"), "sharedInstance");
    var mgr = try0(iconCtrl, "iconManager");
    var rootCtl = try0(mgr, "rootFolderController");
    var rootView = try0(rootCtl, "rootFolderView");
    if (!isPtr(rootView)) rootView = try0(rootCtl, "rootFolderViewIfLoaded");
    say("iconCtrl=" + classOf(iconCtrl) + " mgr=" + classOf(mgr) + " rootCtl=" + classOf(rootCtl) + " rootView=" + classOf(rootView));

    // 3) dock list views
    var dock = try0(mgr, "dockListView");
    if (!isPtr(dock)) dock = try0(iconCtrl, "dockListView");
    if (!isPtr(dock)) dock = try0(rootView, "dockListView");
    var dockSuper = isPtr(dock) ? try0(dock, "superview") : 0;
    say("dockListView=" + classOf(dock) + " " + iconsCount(dock) + " super=" + classOf(dockSuper) + " super2=" + classOf(isPtr(dockSuper) ? try0(dockSuper, "superview") : 0));
    summary.push("DOCK=" + classOf(dock) + "(" + iconsCount(dock) + ") super=" + classOf(dockSuper));

    // 4) floating dock controller/view
    function findFDC() {
        var cands = [iconCtrl, mgr, rootCtl, rootView];
        var sels = ["floatingDockController", "floatingDockViewController"];
        for (var i = 0; i < cands.length; i++) for (var s = 0; s < sels.length; s++) {
            var p = try0(cands[i], sels[s]);
            if (isPtr(p)) { say("fdc via " + classOf(cands[i]) + "." + sels[s] + " -> " + classOf(p)); return p; }
        }
        var fcls = cls("SBFloatingDockController");
        if (isPtr(fcls) && responds(fcls, "sharedInstance")) {
            var sp = msgM(fcls, "sharedInstance");
            if (isPtr(sp)) { say("fdc via SBFloatingDockController.sharedInstance -> " + classOf(sp)); return sp; }
        }
        return 0;
    }
    var fdc = findFDC();
    say("FDC=" + (isPtr(fdc) ? "yes " + classOf(fdc) : "no"));
    summary.push("FDC=" + (isPtr(fdc) ? classOf(fdc) : "no"));
    if (isPtr(fdc)) {
        var fdv = try0(fdc, "floatingDockView");
        say("fdc.floatingDockView=" + classOf(fdv));
        var rils = try0(fdc, "recentIconListView");
        if (!isPtr(rils)) rils = try0(fdv, "recentIconListView");
        var uils = try0(fdc, "userIconListView");
        if (!isPtr(uils)) uils = try0(fdv, "userIconListView");
        var sils = try0(fdc, "suggestionsIconListView");
        if (!isPtr(sils)) sils = try0(fdv, "suggestionsIconListView");
        say("recentIconListView=" + classOf(rils) + " " + iconsCount(rils));
        say("userIconListView=" + classOf(uils) + " " + iconsCount(uils));
        say("suggestionsIconListView=" + classOf(sils) + " " + iconsCount(sils));
        summary.push("RECENTLIST=" + classOf(rils) + "(" + iconsCount(rils) + ") USERLIST=" + classOf(uils) + "(" + iconsCount(uils) + ")");
        var svc = try0(fdc, "suggestionsViewController");
        say("fdc.suggestionsViewController=" + classOf(svc) + (isPtr(svc) ? " maxRecents=" + intVal(try0(svc, "maximumNumberOfRecents")) : ""));
        var sm = try0(fdc, "suggestionsModel");
        say("fdc.suggestionsModel=" + classOf(sm));
        if (isPtr(fdv) && responds(fdv, "recentIconListView")) {
            var r2 = msgM(fdv, "recentIconListView");
            say("fdv.recentIconListView=" + classOf(r2) + " " + iconsCount(r2));
        }
    }

    // 5) defaults / flags
    try {
        var ud = msg(cls("NSUserDefaults"), "standardUserDefaults");
        var keys = ["SBRecentsEnabled", "SBAppLibraryInDockEnabled", "SBFloatingDockEnabled", "SBShowSuggestedAndRecentAppsInDock", "SBShowRecentAppsInDock", "SBRecentAppsInDock"];
        var vals = [];
        for (var k = 0; k < keys.length; k++) {
            var b = intVal(msg(ud, "boolForKey:", ns(keys[k])));
            var o = msg(ud, "objectForKey:", ns(keys[k]));
            vals.push(keys[k] + "=" + (isPtr(o) ? (b ? "true" : "false") : "unset"));
        }
        say("defaults: " + vals.join(" "));
        summary.push("DEFAULTS=" + vals.join(" "));
    } catch (e) { say("defaults error " + e); }
    var df = cls("SBFloatingDockDefaults");
    if (isPtr(df)) {
        var selsD = ["recentsEnabled", "isRecentsEnabled", "appLibraryInDockEnabled", "sharedInstance", "standardDefaults", "defaults"];
        var dres = [];
        for (var di = 0; di < selsD.length; di++) dres.push(selsD[di] + "=" + (responds(df, selsD[di]) ? 1 : 0));
        say("SBFloatingDockDefaults responds: " + dres.join(" "));
        var di0 = try0(df, "sharedInstance");
        if (!isPtr(di0)) di0 = try0(df, "standardDefaults");
        if (isPtr(di0)) say("dockDefaults obj=" + classOf(di0) + " recentsEnabled=" + intVal(try0(di0, "recentsEnabled")) + " appLibraryInDock=" + intVal(try0(di0, "appLibraryInDockEnabled")));
        var dfi = msgM(msgM(df, "alloc"), "init");
        if (isPtr(dfi)) {
            var selsI = ["recentsEnabled", "isRecentsEnabled", "appLibraryInDockEnabled"];
            var ires = [];
            for (var ii = 0; ii < selsI.length; ii++) ires.push(selsI[ii] + "=" + (responds(dfi, selsI[ii]) ? intVal(msgM(dfi, selsI[ii])) : "x"));
            say("dockDefaults instance=" + classOf(dfi) + " " + ires.join(" "));
        }
    }

    // 6) candidate recents data
    var selsR = ["recentApps", "recentIcons", "recentDisplayItems", "suggestedApps", "suggestedIcons"];
    var holders = [iconCtrl, mgr, rootCtl, fdc];
    var rres = [];
    for (var hi = 0; hi < holders.length; hi++) for (var ri = 0; ri < selsR.length; ri++) {
        if (isPtr(holders[hi]) && responds(holders[hi], selsR[ri])) {
            var val = msgM(holders[hi], selsR[ri]);
            rres.push(classOf(holders[hi]) + "." + selsR[ri] + "=" + (isPtr(val) ? classOf(val) + "(" + countOf(val) + ")" : "nil"));
        }
    }
    say("recent candidates: " + (rres.join(" | ") || "none"));
    for (var si = 0; si < summary.length; si++) say("SUMMARY " + summary[si]);
    say("PROBE DONE");
})();
