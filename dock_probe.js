// dock_probe.js v2 - READ-ONLY diagnostic for iPad-style "recent apps in dock"
// on iPhone Duo (iOS 27.1). Runs once via Cyanide QuickLoader; only reads dock
// classes/views/defaults and logs a compact [DockProbe] S... summary at the end.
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
    function shortCls(o) { return classOf(o).replace(/^(SB|_?UI)/, function (m) { return m; }); }
    function countOf(a) { return isPtr(a) ? intVal(msgM(a, "count")) : -1; }
    function try0(o, s) { return (isPtr(o) && responds(o, s)) ? msgM(o, s) : 0; }
    function listInfo(lv) {
        if (!isPtr(lv)) return "nil";
        var v = try0(lv, "visibleIcons");
        if (isPtr(v)) return classOf(lv) + "(v=" + countOf(v) + ")";
        v = try0(lv, "icons");
        if (isPtr(v)) return classOf(lv) + "(i=" + countOf(v) + ")";
        return classOf(lv);
    }
    function yn(b) { return b ? 1 : 0; }
    function respList(o, arr) {
        var out = [];
        for (var i = 0; i < arr.length; i++) out.push(arr[i] + "=" + yn(responds(o, arr[i])));
        return out.join(" ");
    }

    // --- collect summary pieces (only these lines matter; printed at the end) ---
    var S = [];
    var names = ["SBFloatingDockController", "SBFloatingDockView", "SBFloatingDockIconListView", "SBFloatingDockSuggestionsViewController",
        "SBFloatingDockSuggestionsModel", "SBRecentDisplayItemsController", "SBFloatingDockDefaults"];
    var tags = ["FDController", "FDView", "FDListView", "FDSugVC", "FDSugModel", "RecDisp", "FDDefaults"];
    var have = [];
    for (var i = 0; i < names.length; i++) have.push(tags[i] + "=" + yn(isPtr(cls(names[i]))));
    S.push(have.join(" "));

    var iconCtrl = msgM(cls("SBIconController"), "sharedInstance");
    var mgr = try0(iconCtrl, "iconManager");
    var rootCtl = try0(mgr, "rootFolderController");
    var rootView = try0(rootCtl, "rootFolderView");
    if (!isPtr(rootView)) rootView = try0(rootCtl, "rootFolderViewIfLoaded");
    var fdc = 0, via = "";
    var holders = [["iconCtrl", iconCtrl], ["mgr", mgr], ["rootCtl", rootCtl], ["rootView", rootView]];
    var hs = ["floatingDockController", "floatingDockViewController"];
    for (var h = 0; h < holders.length && !isPtr(fdc); h++) for (var s = 0; s < hs.length && !isPtr(fdc); s++) {
        var p = try0(holders[h][1], hs[s]);
        if (isPtr(p)) { fdc = p; via = holders[h][0] + "." + hs[s]; }
    }
    if (!isPtr(fdc)) {
        var fc = cls("SBFloatingDockController");
        if (isPtr(fc) && responds(fc, "sharedInstance")) { var sp = msgM(fc, "sharedInstance"); if (isPtr(sp)) { fdc = sp; via = "sharedInstance"; } }
    }
    S.push("fdc=" + (isPtr(fdc) ? shortCls(fdc) + " via " + via : "none") + " dock=" + shortCls(try0(mgr, "dockListView") || try0(iconCtrl, "dockListView") || try0(rootView, "dockListView")));

    if (isPtr(fdc)) {
        var fdv = try0(fdc, "floatingDockView");
        var rils = try0(fdc, "recentIconListView"); if (!isPtr(rils)) rils = try0(fdv, "recentIconListView");
        var uils = try0(fdc, "userIconListView"); if (!isPtr(uils)) uils = try0(fdv, "userIconListView");
        var sils = try0(fdc, "suggestionsIconListView"); if (!isPtr(sils)) sils = try0(fdv, "suggestionsIconListView");
        S.push("lists recent=" + listInfo(rils) + " user=" + listInfo(uils) + " sug=" + listInfo(sils));
        var svc = try0(fdc, "suggestionsViewController");
        if (!isPtr(svc)) svc = try0(fdc, "floatingDockSuggestionsViewController");
        var sm = try0(fdc, "suggestionsModel");
        S.push("sugVC=" + (isPtr(svc) ? shortCls(svc) + " max=" + intVal(try0(svc, "maximumNumberOfRecents")) + " viewLoaded=" + yn(isPtr(try0(svc, "viewIfLoaded"))) : "nil") + " sugModel=" + (isPtr(sm) ? shortCls(sm) + " max=" + intVal(try0(sm, "maximumNumberOfSuggestions")) + " count=" + countOf(try0(sm, "suggestions")) : "nil"));
        var fdcHas = [];
        var fsel = ["suggestionsViewController", "suggestionsModel", "recentDisplayItemsController", "recentsEnabled", "floatingDockSuggestionsViewController"];
        for (var fi = 0; fi < fsel.length; fi++) fdcHas.push(fsel[fi] + "=" + yn(responds(fdc, fsel[fi])));
        var smHas = [];
        var msel = ["suggestions", "recentApps", "maximumNumberOfSuggestions", "setMaximumNumberOfSuggestions:", "reload"];
        for (var mi = 0; mi < msel.length; mi++) smHas.push(msel[mi] + "=" + yn(responds(sm, msel[mi])));
        var svHas = [];
        var ssel = ["maximumNumberOfRecents", "setMaximumNumberOfRecents:", "recentApps", "suggestions"];
        for (var vi = 0; vi < ssel.length; vi++) svHas.push(ssel[vi] + "=" + yn(responds(svc, ssel[vi])));
        S.push("has fdc[" + fdcHas.join(" ") + "] svc[" + svHas.join(" ") + "] model[" + smHas.join(" ") + "]");
    }

    try {
        var ud = msg(cls("NSUserDefaults"), "standardUserDefaults");
        var keys = ["SBRecentsEnabled", "SBAppLibraryInDockEnabled", "SBShowSuggestedAndRecentAppsInDock", "SBFloatingDockEnabled"];
        var vals = [];
        for (var k = 0; k < keys.length; k++) {
            var o = msg(ud, "objectForKey:", ns(keys[k]));
            vals.push(keys[k] + "=" + (isPtr(o) ? (intVal(msg(ud, "boolForKey:", ns(keys[k]))) ? "true" : "false") : "unset"));
        }
        S.push("defaults " + vals.join(" "));
    } catch (e) { S.push("defaults error " + e); }
    var df = cls("SBFloatingDockDefaults");
    if (isPtr(df)) {
        var dfi = msgM(msgM(df, "alloc"), "init");
        S.push("defInst " + (isPtr(dfi) ? respList(dfi, ["recentsEnabled", "isRecentsEnabled", "appLibraryInDockEnabled"]) : "nil"));
    }

    for (var si = 0; si < S.length; si++) say("S" + (si + 1) + " " + S[si]);
    say("PROBE DONE");
})();
