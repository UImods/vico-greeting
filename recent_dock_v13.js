// recent_dock_v13.js - recents in the Duo dock: cap to 2, vertical layout like
// the user apps, short centered divider, and tighter spacing between dock icons.
// One-shot via Cyanide QuickLoader; in-memory only, respring reverts.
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
        var dataCls = cls("NSData");
        var data = msgM(msgM(dataCls, "alloc"), "initWithBase64EncodedString:options:", ns(b64(bytes)), 0);
        if (!isPtr(data)) return 0;
        var ptr = msgM(data, "bytes");
        if (!isPtr(ptr)) return 0;
        var encStr = ns(encoding);
        var encC = msgM(encStr, "UTF8String");
        if (!isPtr(encC)) return 0;
        return msgM(cls("NSValue"), "valueWithBytes:objCType:", ptr, encC);
    }
    function setCGRect(view, r) { // r = [x,y,w,h]
        var v = nsvalueDoubles(r, "{CGRect={CGPoint=dd}{CGSize=dd}}");
        if (!isPtr(v)) return false;
        msgM(view, "setValue:forKey:", v, ns("frame"));
        return true;
    }
    function frameStr(v) {
        if (!isPtr(v)) return "nil";
        var val = msgM(v, "valueForKey:", ns("frame"));
        if (!isPtr(val)) return "?";
        var d = objcStr(msgM(val, "description"), 160);
        return d.replace(/^NSRect:\s*/, "").replace(/^CGRect:\s*/, "");
    }
    function parseFrame(s) {
        var m = String(s).match(/-?\d+(?:\.\d+)?/g);
        if (!m || m.length < 4) return null;
        var nums = [];
        for (var i = 0; i < 4; i++) nums.push(parseFloat(m[i]));
        return nums;
    }
    function numFromObj(o) { if (!isPtr(o)) return -999; return intVal(msgM(o, "intValue")); }
    function kvcInt(o, key) { return numFromObj(msgM(o, "valueForKey:", ns(key))); }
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
    var rc = try0(sm, "recentsController");
    var dockView = try0(fdc, "dockView");
    var platter = try0(dockView, "mainPlatterView");
    var glass = try0(dockView, "glassContainerView");
    var userList = try0(fdc, "userIconListView");
    var recentList = try0(svc, "listView");
    var divider = try0(dockView, "recentDividerView");

    var L = [];
    function info(tag) {
        var items = try0(sm, "currentDisplayItems"); if (!isPtr(items)) items = try0(sm, "displayItems");
        L.push(tag + " rec=" + intVal(try0(sm, "recentsEnabled")) +
            " maxSug=" + kvcInt(sm, "maxSuggestions") +
            " svcRecs=" + intVal(try0(svc, "numberOfRecents")) +
            " items=" + countOf(items) +
            " rlv=" + countOf(try0(recentList, "icons")) +
            " rcols=" + intVal(try0(recentList, "iconColumnsForCurrentOrientation")));
        L.push(tag + " platter=" + frameStr(platter) + " glass=" + frameStr(glass));
        L.push(tag + " user=" + frameStr(userList) + " div=" + frameStr(divider) + " recent=" + frameStr(recentList));
    }
    L.push("dock=" + classOf(dockView) + " div=" + classOf(divider) + " rlist=" + classOf(recentList));
    info("BEFORE");

    // 1) recents on
    if (intVal(try0(sm, "recentsEnabled")) === 0) {
        if (responds(sm, "setRecentsEnabled:")) msgM(sm, "setRecentsEnabled:", 1);
        else if (responds(sm, "_setRecentsEnabled:")) msgM(sm, "_setRecentsEnabled:", 1);
    }

    // 2) cap to 2
    if (responds(sm, "setMaxSuggestions:")) msgM(sm, "setMaxSuggestions:", 2);
    else msgM(sm, "setValue:forKey:", num(2), ns("maxSuggestions"));
    if (responds(svc, "setNumberOfRecents:")) msgM(svc, "setNumberOfRecents:", 2);
    else msgM(svc, "setValue:forKey:", num(2), ns("numberOfRecents"));

    // 2b) make sure live updates flow: recents controller delegate = suggestions model
    if (isPtr(rc) && responds(rc, "setDelegate:")) {
        msgM(rc, "setDelegate:", sm);
        var del = try0(rc, "delegate");
        L.push("rc delegate set=" + (isPtr(del) ? 1 : 0) + " isModel=" + (String(del) === String(sm) ? 1 : 0));
    } else L.push("rc delegate setter unavailable");

    // 3) recents list uses the same vertical icon layout as the user dock list
    var loc = try0(userList, "iconLocation");
    if (isPtr(loc) && responds(recentList, "setIconLocation:")) msgM(recentList, "setIconLocation:", loc);
    if (responds(recentList, "setOrientation:")) msgM(recentList, "setOrientation:", intVal(try0(userList, "orientation")));

    // 4) short centered divider (48x1) inside the existing divider view
    var newDiv = 0;
    if (isPtr(divider)) {
        var subs = try0(divider, "subviews");
        var sc = countOf(subs);
        for (var si = 0; si < sc; si++) msgM(msgM(subs, "objectAtIndex:", si), "setHidden:", 1);
        var sepCls = cls("SBHFloatingDockSeparatorView");
        newDiv = isPtr(sepCls) ? msgM(msgM(sepCls, "alloc"), "initWithFrame:", 0) : 0;
        if (!isPtr(newDiv)) { var ui = cls("UIView"); newDiv = isPtr(ui) ? msgM(msgM(ui, "alloc"), "initWithFrame:", 0) : 0; }
        if (isPtr(newDiv)) {
            msgM(newDiv, "setTranslatesAutoresizingMaskIntoConstraints:", 0);
            msgM(divider, "addSubview:", newDiv);
            var cw = msgM(msgM(newDiv, "widthAnchor"), "constraintEqualToConstant:", dblBits(48.0));
            var ch = msgM(msgM(newDiv, "heightAnchor"), "constraintEqualToConstant:", dblBits(1.0));
            var ccx = msgM(msgM(newDiv, "centerXAnchor"), "constraintEqualToAnchor:", msgM(divider, "centerXAnchor"));
            var ccy = msgM(msgM(newDiv, "centerYAnchor"), "constraintEqualToAnchor:", msgM(divider, "centerYAnchor"));
            if (isPtr(cw)) msgM(cw, "setActive:", 1);
            if (isPtr(ch)) msgM(ch, "setActive:", 1);
            if (isPtr(ccx)) msgM(ccx, "setActive:", 1);
            if (isPtr(ccy)) msgM(ccy, "setActive:", 1);
        }
    }

    // 5) reload model and refresh dock layout
    if (responds(sm, "_reloadRecentsAndSuggestions")) msgM(sm, "_reloadRecentsAndSuggestions");
    if (responds(recentList, "layoutIconsNow")) msgM(recentList, "layoutIconsNow");
    if (responds(svc, "_didChangeNumberOfIcons")) msgM(svc, "_didChangeNumberOfIcons");
    msgM(dockView, "setNeedsLayout");
    msgM(dockView, "layoutIfNeeded");
    info("AFTER-LAYOUT");

    // 6) tighten spacing between dock icons (keep divider padding unchanged)
    var uF = parseFrame(frameStr(userList)), rF = parseFrame(frameStr(recentList)),
        pf = parseFrame(frameStr(platter)), gF = parseFrame(frameStr(glass)),
        dvF = parseFrame(frameStr(divider));
    var uN = countOf(try0(userList, "icons"));
    var rN = countOf(try0(recentList, "icons"));
    var expPlatterH = -1, expUserH = -1, expRecentY = -1;
    if (!uF || !rF || !pf || !gF || !dvF || uN <= 0 || rN <= 0) {
        L.push("SPACING skipped parse/frames uN=" + uN + " rN=" + rN);
    } else {
        var iconSize = uF[2]; // 48
        var oldGap = uF[3] > uN * iconSize ? (uF[3] - uN * iconSize) / (uN - 1) : 16;
        var newGap = 8.0;
        var topPad = uF[1]; // 12
        var divPadTop = dvF[1] - (uF[1] + uF[3]); // 16
        var divPadBottom = rF[1] - (dvF[1] + dvF[3]); // 16
        var bottomPad = pf[3] - (rF[1] + rF[3]); // 12
        var newUserH = uN * iconSize + (uN - 1) * newGap;
        var newRecentH = rN * iconSize + (rN - 1) * newGap;
        var newDivY = topPad + newUserH + divPadTop;
        var newRecentY = newDivY + dvF[3] + divPadBottom;
        var newPlatterH = newRecentY + newRecentH + bottomPad;
        var newGlassH = newPlatterH;
        var newPlatterY = pf[1] + (pf[3] - newPlatterH) / 2.0; // keep platter centered in dock
        expPlatterH = newPlatterH; expUserH = newUserH; expRecentY = newRecentY;
        L.push("SPACING oldGap=" + oldGap.toFixed(2) + " newGap=" + newGap + " pads=" + topPad + "/" + divPadTop + "/" + divPadBottom + "/" + bottomPad);
        L.push("new userH=" + newUserH.toFixed(1) + " divY=" + newDivY.toFixed(1) + " recentY=" + newRecentY.toFixed(1) + " platterH=" + newPlatterH.toFixed(1) + " platterY=" + newPlatterY.toFixed(1));

        // spacing on the lists
        var sp = nsvalueDoubles([newGap, newGap], "{CGSize=dd}");
        if (isPtr(sp)) {
            msgM(userList, "setValue:forKey:", sp, ns("iconSpacing"));
            msgM(recentList, "setValue:forKey:", sp, ns("iconSpacing"));
        } else L.push("spacing NSValue failed");

        // resize lists
        var okU = setCGRect(userList, [uF[0], uF[1], uF[2], newUserH]);
        var okR = setCGRect(recentList, [rF[0], newRecentY, rF[2], newRecentH]);
        var okD = setCGRect(divider, [dvF[0], newDivY, dvF[2], dvF[3]]);
        // resize the glass/platter background and recenter it in the dock
        var okP = setCGRect(platter, [pf[0], newPlatterY, pf[2], newPlatterH]);
        var okG = setCGRect(glass, [0, 0, gF[2], newGlassH]);
        L.push("set ok user/div/recent/platter/glass=" + (okU?1:0) + (okD?1:0) + (okR?1:0) + (okP?1:0) + (okG?1:0));

        if (responds(userList, "layoutIconsNow")) msgM(userList, "layoutIconsNow");
        if (responds(recentList, "layoutIconsNow")) msgM(recentList, "layoutIconsNow");
        if (isPtr(newDiv)) msgM(divider, "layoutIfNeeded");
    }
    info("AFTER");

    // Verify: only show an alert if the spacing change did NOT take (an alert can trigger a SpringBoard layout pass).
    var aP = parseFrame(frameStr(platter)), aU = parseFrame(frameStr(userList)), aR = parseFrame(frameStr(recentList));
    var spObj = msgM(userList, "valueForKey:", ns("iconSpacing"));
    var spDesc = objcStr(msgM(spObj, "description"), 80);
    var spNums = String(spDesc).match(/-?\d+(?:\.\d+)?/g);
    var spOk = spNums && spNums.length >= 2 && Math.abs(parseFloat(spNums[0]) - 8) < 0.01;
    var framesOk = aP && aU && aR && expPlatterH > 0 && Math.abs(aP[3] - expPlatterH) < 0.6 && Math.abs(aU[3] - expUserH) < 0.6;
    L.push("CHECK spDesc=" + spDesc + " spOk=" + (spOk ? 1 : 0) + " framesOk=" + (framesOk ? 1 : 0) + " expPlatterH=" + expPlatterH.toFixed(1));

    for (var li = 0; li < L.length; li++) say("S" + (li + 1) + " " + L[li]);
    if (!spOk || !framesOk) {
        var dbg = [];
        for (var di = 0; di < L.length; di++) if (L[di].indexOf("BEFORE") === 0 || L[di].indexOf("AFTER") === 0 || L[di].indexOf("CHECK") === 0 || L[di].indexOf("SPACING") === 0 || L[di].indexOf("new ") === 0 || L[di].indexOf("set ok") === 0) dbg.push(L[di]);
        showAlert("Dock Spacing Debug", dbg.join("\n"));
    }
    say("DONE");
})();
