// dock_probe.js v5 - READ-ONLY diagnostic for iPad-style "recent apps in dock"
// on iPhone Duo (iOS 27.1). Logs 4 short [DockProbe] S lines and also shows
// the same summary in an on-screen alert (so no log scrolling is needed).
(function () {
    "use strict";
    function say(m) { try { log("[DockProbe] " + String(m)); } catch (e) {} }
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
    function classOf(o) { var c = msgM(o, "class"); return isPtr(c) ? objcStr(msgM(c, "description"), 90) : ""; }
    function countOf(a) { return isPtr(a) ? intVal(msgM(a, "count")) : -1; }
    function try0(o, s) { return (isPtr(o) && responds(o, s)) ? msgM(o, s) : 0; }
    function yn(b) { return b ? 1 : 0; }
    function vis(lv) { if (!isPtr(lv)) return -1; var v = try0(lv, "visibleIcons"); if (isPtr(v)) return countOf(v); v = try0(lv, "icons"); return isPtr(v) ? countOf(v) : -2; }
    function respFlags(o, arr) { var r = []; for (var i = 0; i < arr.length; i++) r.push((responds(o, arr[i]) ? 1 : 0)); return r.join(""); }

    var cnames = ["SBFloatingDockController", "SBFloatingDockView", "SBFloatingDockIconListView", "SBFloatingDockSuggestionsViewController", "SBFloatingDockSuggestionsModel", "SBRecentDisplayItemsController"];
    var cf = [];
    for (var i = 0; i < cnames.length; i++) cf.push(yn(isPtr(cls(cnames[i]))));
    var s1 = "S1 classes FDController/FDView/FDListView/FDSugVC/FDSugModel/RecDisp = " + cf.join("");

    var iconCtrl = msgM(cls("SBIconController"), "sharedInstance");
    var mgr = try0(iconCtrl, "iconManager");
    var rootCtl = try0(mgr, "rootFolderController");
    var rootView = try0(rootCtl, "rootFolderView"); if (!isPtr(rootView)) rootView = try0(rootCtl, "rootFolderViewIfLoaded");
    var fdc = 0, via = "";
    var holders = [["iconCtrl", iconCtrl], ["mgr", mgr], ["rootCtl", rootCtl], ["rootView", rootView]];
    var hs = ["floatingDockController", "floatingDockViewController"];
    for (var h = 0; h < holders.length && !isPtr(fdc); h++) for (var s = 0; s < hs.length && !isPtr(fdc); s++) {
        var p = try0(holders[h][1], hs[s]);
        if (isPtr(p)) { fdc = p; via = holders[h][0] + "." + hs[s]; }
    }
    if (!isPtr(fdc)) { var fc = cls("SBFloatingDockController"); if (isPtr(fc) && responds(fc, "sharedInstance")) { var sp = msgM(fc, "sharedInstance"); if (isPtr(sp)) { fdc = sp; via = "sharedInstance"; } } }
    var fdv = 0, rils = 0, uils = 0, sils = 0, svc = 0, sm = 0;
    if (isPtr(fdc)) {
        fdv = try0(fdc, "floatingDockView");
        if (!isPtr(fdv)) { var fdvc = try0(fdc, "floatingDockViewController"); fdv = try0(fdvc, "dockView"); if (!isPtr(fdv)) fdv = try0(fdvc, "floatingDockView"); }
        rils = try0(fdc, "recentIconListView"); if (!isPtr(rils)) rils = try0(fdv, "recentIconListView");
        uils = try0(fdc, "userIconListView"); if (!isPtr(uils)) uils = try0(fdv, "userIconListView");
        sils = try0(fdc, "suggestionsIconListView"); if (!isPtr(sils)) sils = try0(fdv, "suggestionsIconListView");
        svc = try0(fdc, "suggestionsViewController"); if (!isPtr(svc)) svc = try0(fdc, "floatingDockSuggestionsViewController");
        sm = try0(fdc, "suggestionsModel");
        if (!isPtr(sm)) sm = try0(svc, "suggestionsModel");
    }
    var s2 = "S2 fdc=" + (isPtr(fdc) ? "yes:" + via : "none") + " fdv=" + yn(isPtr(fdv)) + " recent=" + vis(rils) + " user=" + vis(uils) + " sug=" + vis(sils);
    var s3 = "S3 svc=" + yn(isPtr(svc)) + " sm=" + yn(isPtr(sm)) + " fdcResp[vc,model,recDisp,recentsEnabled]=" +
        respFlags(fdc, ["suggestionsViewController", "suggestionsModel", "recentDisplayItemsController", "recentsEnabled"]);
    var svNames = ["maximumNumberOfRecents:", "setMaximumNumberOfRecents:", "numberOfRecents", "recentApps", "suggestions", "viewIfLoaded", "reload"];
    var smNames = ["suggestions", "recentApps", "maximumNumberOfSuggestions", "setMaximumNumberOfSuggestions:", "reload"];
    var s4 = "S4 svcResp[maxRec,setMaxRec,numRec,recentApps,suggestions,viewLoaded,reload]=" + respFlags(svc, svNames) +
        " maxRec=" + intVal(try0(svc, "maximumNumberOfRecents")) + " numRec=" + intVal(try0(svc, "numberOfRecents")) +
        " modelResp=" + respFlags(sm, smNames) + " sugCount=" + countOf(try0(sm, "suggestions"));

    var lines = [s1, s2, s3, s4];
    for (var li = 0; li < lines.length; li++) say(lines[li]);

    // On-screen alert so the summary can be screenshotted without scrolling logs.
    try {
        var alertCls = cls("UIAlertController");
        if (isPtr(alertCls)) {
            var msgText = lines.join("\n\n");
            var alert = msgM(alertCls, "alertControllerWithTitle:message:preferredStyle:", ns("Dock Probe"), ns(msgText), 1);
            if (isPtr(alert)) {
                var actionCls = cls("UIAlertAction");
                if (isPtr(actionCls)) {
                    var ok = msgM(actionCls, "actionWithTitle:style:handler:", ns("OK"), 0, 0);
                    if (isPtr(ok)) msgM(alert, "addAction:", ok);
                }
                var app = msgM(cls("UIApplication"), "sharedApplication");
                var win = msgM(app, "keyWindow");
                var vc = isPtr(win) ? msgM(win, "rootViewController") : 0;
                for (var k = 0; k < 5 && isPtr(vc); k++) {
                    var pv = msgM(vc, "presentedViewController");
                    if (!isPtr(pv)) break;
                    vc = pv;
                }
                if (!isPtr(vc) && isPtr(app)) {
                    var arr = msgM(app, "windows");
                    var n = isPtr(arr) ? intVal(msgM(arr, "count")) : 0;
                    for (var wi = 0; wi < n && !isPtr(vc); wi++) {
                        var w = msgM(arr, "objectAtIndex:", wi);
                        if (isPtr(w) && intVal(msgM(w, "isHidden")) === 0) vc = msgM(w, "rootViewController");
                    }
                }
                if (isPtr(vc)) {
                    msgM(vc, "presentViewController:animated:completion:", alert, 1, 0);
                    say("alert presented");
                } else {
                    say("alert skipped: no view controller");
                }
            }
        }
    } catch (e) { say("alert error: " + e); }
    say("PROBE DONE");
})();
