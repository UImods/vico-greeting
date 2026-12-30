// Recent Dock 1.2.0 - 2 most recent apps in the Duo dock (all screens: outer + inner portrait/landscape).
// Short centered divider, live updates. Native dock size: the 0.84 platter transform from 1.1.0 is
// gone (it made SpringBoard's app-close animation target land outside the dock). In-memory; run once
// after respring.
(function () {
    "use strict";
    function say(m) { try { log("[RecentDock] " + String(m)); } catch (e) {} }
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
    function num(n) { return msgM(cls("NSNumber"), "numberWithInt:", n); }
    function dblBits(x) {
        var buf = new ArrayBuffer(8), dv = new DataView(buf);
        dv.setFloat64(0, x, true);
        var lo = dv.getUint32(0, true), hi = dv.getUint32(4, true);
        return "0x" + ("00000000" + hi.toString(16)).slice(-8) + ("00000000" + lo.toString(16)).slice(-8);
    }
    var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    function b64(bytes) {
        var out = "", i = 0;
        while (i < bytes.length) {
            var b0 = bytes[i++], has1 = i < bytes.length, b1 = has1 ? bytes[i++] : 0;
            var has2 = i < bytes.length, b2 = has2 ? bytes[i++] : 0;
            out += B64.charAt(b0 >> 2) + B64.charAt(((b0 & 3) << 4) | (b1 >> 4));
            out += has1 ? B64.charAt(((b1 & 15) << 2) | (b2 >> 6)) : "=";
            out += has2 ? B64.charAt(b2 & 63) : "=";
        }
        return out;
    }
    function nsvalueDoubles(values, encoding) {
        var buf = new ArrayBuffer(values.length * 8), dv = new DataView(buf), bytes = [];
        for (var i = 0; i < values.length; i++) dv.setFloat64(i * 8, values[i], true);
        for (var j = 0; j < buf.byteLength; j++) bytes.push(dv.getUint8(j));
        var data = msgM(msgM(cls("NSData"), "alloc"), "initWithBase64EncodedString:options:", ns(b64(bytes)), 0);
        if (!isPtr(data)) return 0;
        var ptr = msgM(data, "bytes");
        if (!isPtr(ptr)) return 0;
        var encStr = ns(encoding), encC = msgM(encStr, "UTF8String");
        if (!isPtr(encC)) return 0;
        return msgM(cls("NSValue"), "valueWithBytes:objCType:", ptr, encC);
    }
    function frameStr(v) {
        if (!isPtr(v)) return "nil";
        var val = msgM(v, "valueForKey:", ns("frame"));
        if (!isPtr(val)) return "?";
        return objcStr(msgM(val, "description"), 160).replace(/^NSRect:\s*/, "").replace(/^CGRect:\s*/, "");
    }
    function parseFrame(s) {
        var m = String(s).match(/-?\d+(?:\.\d+)?/g);
        if (!m || m.length < 4) return null;
        return [parseFloat(m[0]), parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])];
    }
    function kvcInt(o, key) { var v = msgM(o, "valueForKey:", ns(key)); return isPtr(v) ? intVal(msgM(v, "intValue")) : -999; }
    function showAlert(title, text) {
        try {
            var alertCls = cls("UIAlertController");
            if (!isPtr(alertCls)) return;
            var alert = msgM(alertCls, "alertControllerWithTitle:message:preferredStyle:", ns(title), ns(text), 1);
            var actionCls = cls("UIAlertAction");
            if (isPtr(alert) && isPtr(actionCls)) {
                var ok = msgM(actionCls, "actionWithTitle:style:handler:", ns("OK"), 0, 0);
                if (isPtr(ok)) msgM(alert, "addAction:", ok);
            }
            var app = msgM(cls("UIApplication"), "sharedApplication");
            var win = msgM(app, "keyWindow");
            var vc = isPtr(win) ? msgM(win, "rootViewController") : 0;
            for (var k = 0; k < 5 && isPtr(vc); k++) { var pv = msgM(vc, "presentedViewController"); if (!isPtr(pv)) break; vc = pv; }
            if (!isPtr(vc) && isPtr(app)) {
                var arr = msgM(app, "windows"), n = isPtr(arr) ? intVal(msgM(arr, "count")) : 0;
                for (var wi = 0; wi < n && !isPtr(vc); wi++) { var w = msgM(arr, "objectAtIndex:", wi); if (isPtr(w) && intVal(msgM(w, "isHidden")) === 0) vc = msgM(w, "rootViewController"); }
            }
            if (isPtr(vc) && isPtr(alert)) msgM(vc, "presentViewController:animated:completion:", alert, 1, 0);
        } catch (e) { say("alert error " + e); }
    }

    var seen = {};
    var out = [];
    var applied = 0;

    function applyDock(fdc, tag) {
        var line = tag + " ";
        if (!isPtr(fdc)) { out.push(line + "fdc=nil"); return; }
        if (responds(fdc, "loadViewIfNeeded")) msgM(fdc, "loadViewIfNeeded");
        var svc = try0(fdc, "suggestionsViewController");
        var sm = isPtr(svc) ? try0(svc, "suggestionsModel") : 0;
        var rc = isPtr(sm) ? try0(sm, "recentsController") : 0;
        var dockView = try0(fdc, "dockView"); if (!isPtr(dockView)) dockView = try0(fdc, "floatingDockView");
        var platter = isPtr(dockView) ? try0(dockView, "mainPlatterView") : 0;
        var userList = try0(fdc, "userIconListView"); if (!isPtr(userList) && isPtr(dockView)) userList = try0(dockView, "userIconListView");
        var recentList = isPtr(svc) ? try0(svc, "listView") : 0;
        if (!isPtr(recentList)) recentList = try0(fdc, "recentIconListView");
        if (!isPtr(recentList) && isPtr(dockView)) recentList = try0(dockView, "recentIconListView");
        var divider = isPtr(dockView) ? try0(dockView, "recentDividerView") : 0;
        if (!isPtr(sm) || !isPtr(svc) || !isPtr(dockView) || !isPtr(platter) || !isPtr(userList) || !isPtr(recentList) || !isPtr(divider)) {
            out.push(line + "missing svc=" + (isPtr(svc)?1:0) + " sm=" + (isPtr(sm)?1:0) + " dv=" + (isPtr(dockView)?1:0) + " pl=" + (isPtr(platter)?1:0) + " ul=" + (isPtr(userList)?1:0) + " rl=" + (isPtr(recentList)?1:0) + " div=" + (isPtr(divider)?1:0));
            return;
        }

        // recents on + cap 2 + live updates
        if (intVal(try0(sm, "recentsEnabled")) === 0) {
            if (responds(sm, "setRecentsEnabled:")) msgM(sm, "setRecentsEnabled:", 1);
            else if (responds(sm, "_setRecentsEnabled:")) msgM(sm, "_setRecentsEnabled:", 1);
        }
        if (responds(sm, "setMaxSuggestions:")) msgM(sm, "setMaxSuggestions:", 2);
        else msgM(sm, "setValue:forKey:", num(2), ns("maxSuggestions"));
        if (responds(svc, "setNumberOfRecents:")) msgM(svc, "setNumberOfRecents:", 2);
        else msgM(svc, "setValue:forKey:", num(2), ns("numberOfRecents"));
        if (isPtr(rc) && responds(rc, "setDelegate:")) msgM(rc, "setDelegate:", sm);

        // recents list vertical like user apps
        var loc = try0(userList, "iconLocation");
        if (isPtr(loc) && responds(recentList, "setIconLocation:")) msgM(recentList, "setIconLocation:", loc);
        if (responds(recentList, "setOrientation:")) msgM(recentList, "setOrientation:", intVal(try0(userList, "orientation")));

        // short centered divider
        var subs = try0(divider, "subviews"), sc = countOf(subs);
        for (var si = 0; si < sc; si++) msgM(msgM(subs, "objectAtIndex:", si), "setHidden:", 1);
        var sepCls = cls("SBHFloatingDockSeparatorView");
        var nv = isPtr(sepCls) ? msgM(msgM(sepCls, "alloc"), "initWithFrame:", 0) : 0;
        var cw = 0, ch = 0;
        if (isPtr(nv)) {
            msgM(nv, "setTranslatesAutoresizingMaskIntoConstraints:", 0);
            msgM(divider, "addSubview:", nv);
            cw = msgM(msgM(nv, "widthAnchor"), "constraintEqualToAnchor:multiplier:", msgM(divider, "widthAnchor"), dblBits(0.6667));
            ch = msgM(msgM(nv, "heightAnchor"), "constraintEqualToAnchor:multiplier:", msgM(divider, "heightAnchor"), dblBits(0.6667));
            var cwMin = msgM(msgM(nv, "widthAnchor"), "constraintGreaterThanOrEqualToConstant:", dblBits(1.0));
            var chMin = msgM(msgM(nv, "heightAnchor"), "constraintGreaterThanOrEqualToConstant:", dblBits(1.0));
            var ccx = msgM(msgM(nv, "centerXAnchor"), "constraintEqualToAnchor:", msgM(divider, "centerXAnchor"));
            var ccy = msgM(msgM(nv, "centerYAnchor"), "constraintEqualToAnchor:", msgM(divider, "centerYAnchor"));
            if (isPtr(cw)) msgM(cw, "setActive:", 1);
            if (isPtr(ch)) msgM(ch, "setActive:", 1);
            if (isPtr(cwMin)) msgM(cwMin, "setActive:", 1);
            if (isPtr(chMin)) msgM(chMin, "setActive:", 1);
            if (isPtr(ccx)) msgM(ccx, "setActive:", 1);
            if (isPtr(ccy)) msgM(ccy, "setActive:", 1);
        }

        // reload + layout
        if (responds(sm, "_reloadRecentsAndSuggestions")) msgM(sm, "_reloadRecentsAndSuggestions");
        if (responds(recentList, "layoutIconsNow")) msgM(recentList, "layoutIconsNow");
        if (responds(svc, "_didChangeNumberOfIcons")) msgM(svc, "_didChangeNumberOfIcons");
        if (responds(dockView, "setNeedsLayout")) msgM(dockView, "setNeedsLayout");
        if (responds(dockView, "layoutIfNeeded")) msgM(dockView, "layoutIfNeeded");

        // No platter transform: keep the dock at its native size so SpringBoard's app-close animation
        // targets the dock icon correctly. Clear any leftover 0.84 transform from 1.1.0 if this runs
        // before a respring has already cleared it.
        var idtf = nsvalueDoubles([1, 0, 0, 1, 0, 0], "{CGAffineTransform=dddddd}");
        if (isPtr(idtf)) msgM(platter, "setValue:forKey:", idtf, ns("transform"));
        // The divider child's size is driven by Auto Layout multipliers against the divider's
        // own width/height (2/3 of the long side, 1pt minimum thickness), so it automatically
        // becomes a short horizontal line in a vertical side dock and a short vertical line
        // in the horizontal bottom dock when the inner screen rotates.
        var uF = parseFrame(frameStr(userList));
        var isHoriz = !!(uF && uF[2] > uF[3]);
        if (isPtr(nv)) msgM(divider, "layoutIfNeeded");

        applied++;
        out.push(line + "ori=" + (isHoriz ? "H" : "V") + " rec=" + intVal(try0(sm, "recentsEnabled")) + " maxSug=" + kvcInt(sm, "maxSuggestions") + " svcRecs=" + intVal(try0(svc, "numberOfRecents")) + " rcols=" + intVal(try0(recentList, "iconColumnsForCurrentOrientation")) + " platter=" + frameStr(platter));
        say(tag + " applied " + out[out.length - 1]);
    }

    var app = msgM(cls("UIApplication"), "sharedApplication");
    var set = isPtr(app) && responds(app, "connectedScenes") ? msgM(app, "connectedScenes") : 0;
    var arr = isPtr(set) ? msgM(set, "allObjects") : 0;
    var n = countOf(arr);
    out.push("scenes=" + n);
    for (var i = 0; i < n && i < 8; i++) {
        var scene = msgM(arr, "objectAtIndex:", i);
        if (!isPtr(scene)) continue;
        var fdcOuter = try0(scene, "floatingDockController");
        var fdc = try0(fdcOuter, "floatingDockViewController");
        if (!isPtr(fdc) && isPtr(fdcOuter)) fdc = fdcOuter;
        if (!isPtr(fdc)) { out.push("S" + i + " no-fdc"); continue; }
        var key = String(fdc);
        if (seen[key]) { out.push("S" + i + " dup"); continue; }
        seen[key] = true;
        applyDock(fdc, "S" + i);
    }
    if (applied === 0) {
        var mgr = try0(msgM(cls("SBIconController"), "sharedInstance"), "iconManager");
        var fdc0 = try0(mgr, "floatingDockViewController");
        if (isPtr(fdc0)) applyDock(fdc0, "MGR");
    }
    out.push("applied=" + applied);

    for (var li = 0; li < out.length; li++) say("S" + (li + 1) + " " + out[li]);
    say("DONE");
})();
