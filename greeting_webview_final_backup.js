// good_evening_webview.js
// Home-screen time-of-day greeting + Top Off weather in a transparent WKWebView
// hosted by SpringBoard (created through Cyanide QuickLoader -> RemoteCall).
// The page in the WKWebView updates itself without any Cyanide timer:
// greeting text checked every 15 s, Top Off snapshot polled every 60 s.
// Only weather source: the Top Off M88 snapshot in the greeting Worker.
// No WeatherKit / Open-Meteo calls; on sync failure the last known Top Off
// reading stays on screen. Run once after a respring/reboot; Re-run replaces it.
//
// @param: text | userName | Name after the greeting (optional) | Vico |
// @param: slider | posY | Vertical position (pt, bigger = lower) | 19.79 | 0-1400
// @param: slider | posX | Horizontal position (pt, bigger = right) | 40 | 0-1400
// @param: slider | fontSize | Font size (pt) | 21.95 | 12-80
// @param: switch | showTemp | Show weather icon and temperature | true
// @param: switch | showUpdated | Show "Updated HH:MM" time stamp on Home Screen | true
// @param: slider | updatedRight | Updated time: distance from right edge (pt) | 98.52 | 0-600
// @param: slider | updatedBottom | Updated time: distance from bottom edge (pt) | 17.42 | 0-500
// @param: color | textColor | Text color | #FFFFFF
// @param: text | syncURL | Top Off sync URL (URL of the snapshot endpoint) | https://topoff-vico-greeting.alberto-houtmann.workers.dev/v1/snapshot |
// @param: text | syncKey | Top Off sync key | 1d0ea6c4ddd780b8c05f65664e92a4220f1cf7eb9f325e4bb42147f7844085c7 |
// @param: switch | debug | Show a small web status line for testing | false

(function () {
    "use strict";

    // Tags: same label tag as the old UILabel script so a Re-run removes it,
    // our current WKWebView tag, and the previous WebView tag (so the first run
    // of this build replaces older WebViews that lack the reload observers).
    var TAG_LABEL = 0x47444556;
    var TAG_WEBVIEW = 0x47445757;
    var TAG_WEBVIEW_OLD = 0x47445756;

    var HTML_TEMPLATE = "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<style>\nhtml,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%;text-size-adjust:100%;}\n#g{position:absolute;left:40px;top:19.79px;white-space:nowrap;font-family:-apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"SF Pro Display\",\"Helvetica Neue\",Helvetica,Arial,sans-serif;font-size:21.95px;font-weight:400;line-height:normal;color:#FFFFFF;letter-spacing:0;margin:0;padding:0;display:flex;align-items:center;}\n#g .wi{display:inline-block;width:1.2em;height:1.2em;line-height:0;margin-right:0.16em;flex:0 0 auto;}\n#g .wi svg{display:block;width:100%;height:100%;overflow:visible;}\n#g .wt{display:inline-block;white-space:nowrap;}\n#u{position:absolute;right:98.52px;bottom:17.42px;white-space:nowrap;font-family:-apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"Helvetica Neue\",Helvetica,Arial,sans-serif;font-size:12.5px;font-weight:500;line-height:1.2;color:rgba(255,255,255,0.94);letter-spacing:0;text-shadow:0 1px 3px rgba(0,0,0,0.65);display:none;margin:0;padding:0;}\n#dbg{position:absolute;left:8px;right:8px;bottom:10px;text-align:center;font-family:-apple-system,sans-serif;font-size:11px;line-height:1.3;color:rgba(255,255,255,0.92);text-shadow:0 1px 2px rgba(0,0,0,0.85);display:none;white-space:nowrap;overflow:hidden;}\n</style></head>\n<body>\n<div id=\"g\"></div>\n<div id=\"u\"></div>\n<div id=\"dbg\"></div>\n<script>\n(function () {\n\"use strict\";\nvar CFG = __CONFIG_JSON__;\nvar el = document.getElementById(\"g\");\nvar u = document.getElementById(\"u\");\nvar dbg = document.getElementById(\"dbg\");\nvar TICK_MS = 15000;\nvar SYNC_POLL_MS = 60000;\nvar weatherData = null, syncLastOkMs = 0;\nvar latestText = \"\", lastHtml = \"\";\nvar updatedText = \"Updated --:--\";\nvar nextSyncAt = 0, lastWakeMs = 0;\nvar lastStatus = \"starting\", lastSyncText = \"never\", lastErr = \"\";\nvar syncBusy = false;\n\nfunction pad2(n) { return (n < 10 ? \"0\" : \"\") + n; }\nfunction hhmmss() { var d = new Date(); return pad2(d.getHours()) + \":\" + pad2(d.getMinutes()) + \":\" + pad2(d.getSeconds()); }\nfunction fmtTime12(d) {\n    var h = d.getHours(), m = d.getMinutes();\n    var ap = (h >= 12) ? \"PM\" : \"AM\";\n    h = h % 12; if (h === 0) h = 12;\n    return h + \":\" + (m < 10 ? \"0\" : \"\") + m + \" \" + ap;\n}\nfunction log(s) { try { console.log(\"[GreetingWV] \" + s); } catch (e) {} }\nfunction escHtml(s) {\n    return String(s).replace(/&/g, \"&amp;\").replace(/</g, \"&lt;\").replace(/>/g, \"&gt;\").replace(/\"/g, \"&quot;\");\n}\n\n// Small persistent \"Updated 12:31 PM\" stamp = local time of the last successful\n// Top Off snapshot poll. Set up once at page start.\nif (u && CFG.showUpdated) {\n    u.style.right = Number(CFG.updatedRight) + \"px\";\n    u.style.bottom = Number(CFG.updatedBottom) + \"px\";\n    u.style.display = \"block\";\n    u.textContent = updatedText;\n}\nfunction setUpdated(d) {\n    updatedText = \"Updated \" + fmtTime12(d);\n    if (u && CFG.showUpdated) u.textContent = updatedText;\n}\n\n// Times: Morning 5:00-11:59, Afternoon 12:00-16:59,\n// Evening 17:00-20:59, Night 21:00-4:59.\nfunction greetingForHour(hour) {\n    return (hour >= 5 && hour < 12) ? \"Good Morning\"\n         : (hour >= 12 && hour < 17) ? \"Good Afternoon\"\n         : (hour >= 17 && hour < 21) ? \"Good Evening\"\n         : \"Good Night\";\n}\n\n// ==== Weather icons (Apple Weather / SF Symbols style multicolor SVGs) =====\n// Self-contained inline SVGs so the greeting works offline and needs no WebKit\n// symbol bridge. Shapes mimic the stock Weather app's multicolor glyphs.\nvar CLOUD = \"M17.5 47C9.5 47 4.5 41.5 4.5 34.5 4.5 27.5 9.5 22.2 16.2 21.2 18.5 13.6 25 8.5 33 8.5 42 8.5 49 14.6 50.3 22.6 55.6 23.8 59.5 28.2 59.5 34 59.5 41.3 54 47 46.5 47Z\";\nvar IDEFS = \"<defs>\"\n    + \"<linearGradient id=\\\"wsg\\\" x1=\\\"0\\\" y1=\\\"0\\\" x2=\\\"0\\\" y2=\\\"1\\\"><stop offset=\\\"0\\\" stop-color=\\\"#FFE566\\\"/><stop offset=\\\"1\\\" stop-color=\\\"#FFA41B\\\"/></linearGradient>\"\n    + \"<linearGradient id=\\\"wcg\\\" x1=\\\"0.15\\\" y1=\\\"0\\\" x2=\\\"0.85\\\" y2=\\\"1\\\"><stop offset=\\\"0\\\" stop-color=\\\"#FFFFFF\\\"/><stop offset=\\\"1\\\" stop-color=\\\"#BFCBDD\\\"/></linearGradient>\"\n    + \"<linearGradient id=\\\"wrg\\\" x1=\\\"0\\\" y1=\\\"0\\\" x2=\\\"0\\\" y2=\\\"1\\\"><stop offset=\\\"0\\\" stop-color=\\\"#7AD7FF\\\"/><stop offset=\\\"1\\\" stop-color=\\\"#1F8FFF\\\"/></linearGradient>\"\n    + \"<linearGradient id=\\\"wmg\\\" x1=\\\"0\\\" y1=\\\"0\\\" x2=\\\"1\\\" y2=\\\"1\\\"><stop offset=\\\"0\\\" stop-color=\\\"#FFF4C2\\\"/><stop offset=\\\"1\\\" stop-color=\\\"#FFD24A\\\"/></linearGradient>\"\n    + \"<linearGradient id=\\\"wbg\\\" x1=\\\"0\\\" y1=\\\"0\\\" x2=\\\"0\\\" y2=\\\"1\\\"><stop offset=\\\"0\\\" stop-color=\\\"#FFE566\\\"/><stop offset=\\\"1\\\" stop-color=\\\"#FFA41B\\\"/></linearGradient>\"\n    + \"</defs>\";\nfunction svgOpen() { return \"<svg viewBox=\\\"0 0 64 64\\\" xmlns=\\\"http://www.w3.org/2000/svg\\\">\" + IDEFS; }\nfunction flake(x, y, r) {\n    var dx = Math.round(r * 0.866 * 10) / 10, dy = Math.round(r * 0.5 * 10) / 10;\n    return \"M\" + (x - r) + \" \" + y + \"H\" + (x + r)\n        + \"M\" + (x - dx) + \" \" + (y - dy) + \"L\" + (x + dx) + \" \" + (y + dy)\n        + \"M\" + (x - dx) + \" \" + (y + dy) + \"L\" + (x + dx) + \" \" + (y - dy);\n}\nvar ICON_CLOUD_RAISED = \"<g transform=\\\"translate(3.5 0) scale(0.9)\\\"><path d=\\\"\" + CLOUD + \"\\\" fill=\\\"url(#wcg)\\\"/></g>\";\nvar ICON_SUN = svgOpen()\n    + \"<g transform=\\\"translate(32 32)\\\" fill=\\\"url(#wsg)\\\"><circle r=\\\"12.5\\\"/>\"\n    + \"<path d=\\\"M19 0H25.5M-19 0H-25.5M0 19V25.5M0-19V-25.5M13.44 13.44L18.03 18.03M-13.44 13.44L-18.03 18.03M13.44-13.44L18.03-18.03M-13.44-13.44L-18.03-18.03\\\" stroke=\\\"url(#wsg)\\\" stroke-width=\\\"5\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></g></svg>\";\nvar ICON_MOON = svgOpen()\n    + \"<defs><mask id=\\\"wmm\\\"><rect width=\\\"64\\\" height=\\\"64\\\" fill=\\\"#fff\\\"/><circle cx=\\\"40\\\" cy=\\\"24\\\" r=\\\"17\\\" fill=\\\"#000\\\"/></mask></defs>\"\n    + \"<circle cx=\\\"29\\\" cy=\\\"34\\\" r=\\\"19\\\" fill=\\\"url(#wmg)\\\" mask=\\\"url(#wmm)\\\"/>\"\n    + \"<path d=\\\"M47 13l2.1 4.4 4.6 2.1-4.6 2.1L47 26l-2.1-4.4-4.6-2.1 4.6-2.1z\\\" fill=\\\"#FFF4C2\\\"/>\"\n    + \"<path d=\\\"M54 34l1.4 2.9 3 1.4-3 1.4L54 42.6l-1.4-2.9-3-1.4 3-1.4z\\\" fill=\\\"#FFE9A8\\\"/></svg>\";\nvar ICON_CLOUD = svgOpen() + \"<path d=\\\"\" + CLOUD + \"\\\" fill=\\\"url(#wcg)\\\"/></svg>\";\nvar ICON_CLOUDSUN = svgOpen()\n    + \"<g transform=\\\"translate(43 22)\\\" fill=\\\"url(#wsg)\\\"><circle r=\\\"8.6\\\"/>\"\n    + \"<path d=\\\"M13 0H18.5M-13 0H-18.5M0 13V18.5M0-13V-18.5M9.19 9.19L13.08 13.08M-9.19 9.19L-13.08 13.08M9.19-9.19L13.08-13.08M-9.19-9.19L-13.08-13.08\\\" stroke=\\\"url(#wsg)\\\" stroke-width=\\\"3.8\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></g>\"\n    + \"<g transform=\\\"translate(1 10) scale(0.88)\\\"><path d=\\\"\" + CLOUD + \"\\\" fill=\\\"url(#wcg)\\\"/></g></svg>\";\nvar ICON_CLOUDMOON = svgOpen()\n    + \"<defs><mask id=\\\"wmm\\\"><rect width=\\\"64\\\" height=\\\"64\\\" fill=\\\"#fff\\\"/><circle cx=\\\"48\\\" cy=\\\"15\\\" r=\\\"11.5\\\" fill=\\\"#000\\\"/></mask></defs>\"\n    + \"<circle cx=\\\"42\\\" cy=\\\"21\\\" r=\\\"13\\\" fill=\\\"url(#wmg)\\\" mask=\\\"url(#wmm)\\\"/>\"\n    + \"<g transform=\\\"translate(1 10) scale(0.88)\\\"><path d=\\\"\" + CLOUD + \"\\\" fill=\\\"url(#wcg)\\\"/></g></svg>\";\nvar ICON_FOG = svgOpen()\n    + \"<g transform=\\\"translate(5.5 -1) scale(0.86)\\\"><path d=\\\"\" + CLOUD + \"\\\" fill=\\\"url(#wcg)\\\"/></g>\"\n    + \"<path d=\\\"M12 48H52M18 55H46M22 61.5H42\\\" stroke=\\\"#D6DEEA\\\" stroke-width=\\\"3.8\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_HAZE = svgOpen()\n    + \"<g transform=\\\"translate(32 25)\\\" fill=\\\"url(#wsg)\\\"><circle r=\\\"10.5\\\"/>\"\n    + \"<path d=\\\"M15.5 0H20.5M-15.5 0H-20.5M0 15.5V20.5M0-15.5V-20.5M10.96 10.96L14.5 14.5M-10.96 10.96L-14.5 14.5M10.96-10.96L14.5-14.5M-10.96-10.96L-14.5-14.5\\\" stroke=\\\"url(#wsg)\\\" stroke-width=\\\"4.2\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></g>\"\n    + \"<path d=\\\"M10 52H54M18 59H46\\\" stroke=\\\"#D6DEEA\\\" stroke-width=\\\"4\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_WIND = \"<svg viewBox=\\\"0 0 64 64\\\" xmlns=\\\"http://www.w3.org/2000/svg\\\" fill=\\\"none\\\" stroke=\\\"#E9EEF6\\\" stroke-width=\\\"5\\\" stroke-linecap=\\\"round\\\" stroke-linejoin=\\\"round\\\">\"\n    + \"<path d=\\\"M6 23H37a6 6 0 1 0-6-6\\\"/><path d=\\\"M6 35H47a7.5 7.5 0 1 1-7.5 7.5\\\"/><path d=\\\"M11 47H27a5 5 0 1 1-5 5\\\"/></svg>\";\nvar ICON_DRIZZLE = svgOpen() + ICON_CLOUD_RAISED\n    + \"<path d=\\\"M26 47L24 54M38 47L36 54\\\" stroke=\\\"url(#wrg)\\\" stroke-width=\\\"4\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_RAIN = svgOpen() + ICON_CLOUD_RAISED\n    + \"<path d=\\\"M23 46.5L20 54.5M34 46.5L31 54.5M45 46.5L42 54.5\\\" stroke=\\\"url(#wrg)\\\" stroke-width=\\\"4.6\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_HEAVYRAIN = svgOpen() + ICON_CLOUD_RAISED\n    + \"<path d=\\\"M21 46L18.5 53M33 46L30.5 53M45 46L42.5 53M27 54.5L25 61M39 54.5L37 61\\\" stroke=\\\"url(#wrg)\\\" stroke-width=\\\"4.4\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_SUNSHOWERS = svgOpen()\n    + \"<g transform=\\\"translate(45 18)\\\" fill=\\\"url(#wsg)\\\"><circle r=\\\"7.6\\\"/>\"\n    + \"<path d=\\\"M11.5 0H16.5M-11.5 0H-16.5M0 11.5V16.5M0-11.5V-16.5M8.1 8.1L11.3 11.3M-8.1 8.1L-11.3 11.3M8.1-8.1L11.3-11.3M-8.1-8.1L-11.3-11.3\\\" stroke=\\\"url(#wsg)\\\" stroke-width=\\\"3.4\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></g>\"\n    + \"<g transform=\\\"translate(4 1) scale(0.82)\\\"><path d=\\\"\" + CLOUD + \"\\\" fill=\\\"url(#wcg)\\\"/></g>\"\n    + \"<path d=\\\"M25 47L22.5 55M37 47L34.5 55\\\" stroke=\\\"url(#wrg)\\\" stroke-width=\\\"4.2\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_SLEET = svgOpen() + ICON_CLOUD_RAISED\n    + \"<path d=\\\"M22 47L19.5 54.5M44 47L41.5 54.5\\\" stroke=\\\"url(#wrg)\\\" stroke-width=\\\"4.2\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/>\"\n    + \"<path d=\\\"\" + flake(32, 55, 4) + \"\\\" stroke=\\\"#EAF5FF\\\" stroke-width=\\\"2.4\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_SNOW = svgOpen() + ICON_CLOUD_RAISED\n    + \"<path d=\\\"\" + flake(21, 50.5, 3.2) + \" \" + flake(43, 50.5, 3.2) + \" \" + flake(32, 57, 3.6) + \"\\\" stroke=\\\"#EAF5FF\\\" stroke-width=\\\"2.4\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/></svg>\";\nvar ICON_THUNDER = svgOpen() + ICON_CLOUD_RAISED\n    + \"<path d=\\\"M19 46.5L16.5 53.5M47 46.5L44.5 53.5\\\" stroke=\\\"url(#wrg)\\\" stroke-width=\\\"4.2\\\" stroke-linecap=\\\"round\\\" fill=\\\"none\\\"/>\"\n    + \"<path d=\\\"M35.5 42.5L24.5 55.5H31.5L27.5 63.5L43 49H35L40 42.5Z\\\" fill=\\\"url(#wbg)\\\"/></svg>\";\nvar ICON_STORM = \"<svg viewBox=\\\"0 0 64 64\\\" xmlns=\\\"http://www.w3.org/2000/svg\\\" fill=\\\"none\\\" stroke=\\\"#E3EDF9\\\" stroke-width=\\\"5\\\" stroke-linecap=\\\"round\\\">\"\n    + \"<path d=\\\"M27 31C27 22 20 15 11 17\\\"/><path d=\\\"M37 33C37 42 44 49 53 47\\\"/>\"\n    + \"<circle cx=\\\"32\\\" cy=\\\"32\\\" r=\\\"4.6\\\" fill=\\\"#E3EDF9\\\" stroke=\\\"none\\\"/></svg>\";\nvar ICON_FRIGID = \"<svg viewBox=\\\"0 0 64 64\\\" xmlns=\\\"http://www.w3.org/2000/svg\\\" fill=\\\"none\\\" stroke=\\\"#E4F2FF\\\" stroke-linecap=\\\"round\\\">\"\n    + \"<path d=\\\"M11 32H53M17.6 15L46.4 49M17.6 49L46.4 15\\\" stroke-width=\\\"4.4\\\"/>\"\n    + \"<path d=\\\"\" + flake(32, 32, 8) + \"\\\" stroke-width=\\\"3\\\"/></svg>\";\nvar ICONS = {\n    sun: ICON_SUN, moon: ICON_MOON, cloud: ICON_CLOUD, cloudsun: ICON_CLOUDSUN, cloudmoon: ICON_CLOUDMOON,\n    fog: ICON_FOG, haze: ICON_HAZE, wind: ICON_WIND, drizzle: ICON_DRIZZLE, sunshowers: ICON_SUNSHOWERS,\n    rain: ICON_RAIN, heavyrain: ICON_HEAVYRAIN, sleet: ICON_SLEET, snow: ICON_SNOW, thunder: ICON_THUNDER,\n    storm: ICON_STORM, frigid: ICON_FRIGID\n};\nfunction iconSvg(key) { return ICONS[key] || ICONS.cloud; }\n\n// Top Off snapshot condition (conditionId, fallback condition text) -> icon key.\nfunction topOffIcon(conditionId, conditionText, isDay) {\n    var key = String(conditionId || \"\").toLowerCase().replace(/[^a-z]/g, \"\");\n    var text = String(conditionText || \"\").toLowerCase();\n    if (!key) {\n        if (text.indexOf(\"thunder\") !== -1 || text.indexOf(\"storm\") !== -1) key = \"thunderstorms\";\n        else if (text.indexOf(\"blizzard\") !== -1 || text.indexOf(\"flurr\") !== -1 || text.indexOf(\"snow\") !== -1) key = \"snow\";\n        else if (text.indexOf(\"sleet\") !== -1 || text.indexOf(\"wintry\") !== -1 || text.indexOf(\"hail\") !== -1) key = \"sleet\";\n        else if (text.indexOf(\"freezing rain\") !== -1) key = \"freezingrain\";\n        else if (text.indexOf(\"drizzle\") !== -1) key = \"drizzle\";\n        else if (text.indexOf(\"rain\") !== -1 || text.indexOf(\"shower\") !== -1) key = \"rain\";\n        else if (text.indexOf(\"fog\") !== -1 || text.indexOf(\"haze\") !== -1 || text.indexOf(\"smoke\") !== -1) key = \"foggy\";\n        else if (text.indexOf(\"wind\") !== -1 || text.indexOf(\"breez\") !== -1) key = \"windy\";\n        else if (text.indexOf(\"partly\") !== -1) key = \"partlycloudy\";\n        else if (text.indexOf(\"mostly cloudy\") !== -1) key = \"mostlycloudy\";\n        else if (text.indexOf(\"cloud\") !== -1 || text.indexOf(\"overcast\") !== -1) key = \"cloudy\";\n        else if (text.indexOf(\"mostly sunny\") !== -1 || text.indexOf(\"mostly clear\") !== -1) key = \"mostlyclear\";\n        else if (text.indexOf(\"sunny\") !== -1 || text.indexOf(\"clear\") !== -1) key = \"clear\";\n    }\n    switch (key) {\n        case \"clear\": case \"mostlyclear\": return isDay ? \"sun\" : \"moon\";\n        case \"hot\": return \"sun\";\n        case \"partlycloudy\": case \"mostlycloudy\": return isDay ? \"cloudsun\" : \"cloudmoon\";\n        case \"cloudy\": case \"overcast\": return \"cloud\";\n        case \"foggy\": return \"fog\";\n        case \"haze\": case \"smoky\": case \"blowingdust\": return \"haze\";\n        case \"breezy\": case \"windy\": return \"wind\";\n        case \"drizzle\": case \"freezingdrizzle\": return \"drizzle\";\n        case \"sunshowers\": return \"sunshowers\";\n        case \"rain\": return \"rain\";\n        case \"heavyrain\": return \"heavyrain\";\n        case \"freezingrain\": return \"sleet\";\n        case \"flurries\": case \"sunflurries\": return \"snow\";\n        case \"sleet\": case \"wintrymix\": case \"hail\": return \"sleet\";\n        case \"snow\": case \"heavysnow\": case \"blowingsnow\": case \"blizzard\": return \"snow\";\n        case \"isolatedthunderstorms\": case \"scatteredthunderstorms\": case \"thunderstorms\": case \"strongstorms\": return \"thunder\";\n        case \"tropicalstorm\": case \"hurricane\": return \"storm\";\n        case \"frigid\": return \"frigid\";\n        default: return \"cloud\";\n    }\n}\n\nfunction updateDebug() {\n    if (!dbg || !CFG.debug) return;\n    dbg.style.display = \"block\";\n    dbg.textContent = \"webview ok \\u00b7 \" + hhmmss() + \" \\u00b7 \" + lastStatus + \" \\u00b7 sync \" + lastSyncText + (lastErr ? \" \\u00b7 err \" + lastErr : \"\");\n}\n\nfunction render() {\n    var g = greetingForHour(new Date().getHours());\n    if (CFG.name) g = g + \", \" + CFG.name;\n    var plain = weatherData ? (weatherData.temp + \"\\u00B0 \" + g) : g;\n    var html = \"\";\n    if (weatherData && CFG.showTemp) html += \"<span class=\\\"wi\\\">\" + iconSvg(weatherData.icon) + \"</span>\";\n    html += \"<span class=\\\"wt\\\">\" + escHtml(plain) + \"</span>\";\n    if (html !== lastHtml) {\n        lastHtml = html;\n        el.innerHTML = html;\n    }\n    latestText = plain;\n    updateDebug();\n}\n\nfunction applyWeather(w) {\n    weatherData = { icon: w.icon, temp: w.temp };\n    render();\n}\n\nfunction fetchJSON(url, opts, timeoutMs) {\n    return new Promise(function (resolve, reject) {\n        var ctl = (typeof AbortController !== \"undefined\") ? new AbortController() : null;\n        var done = false;\n        var timer = setTimeout(function () {\n            if (done) return;\n            done = true;\n            if (ctl) { try { ctl.abort(); } catch (e) {} }\n            reject(new Error(\"timeout\"));\n        }, timeoutMs || 8000);\n        var o = { cache: \"no-store\" };\n        if (opts) for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) o[k] = opts[k];\n        if (ctl) o.signal = ctl.signal;\n        fetch(url, o).then(function (r) {\n            if (!r.ok) { if (!done) { done = true; clearTimeout(timer); reject(new Error(\"HTTP \" + r.status)); } return null; }\n            return r.json().then(function (j) {\n                if (done) return;\n                done = true; clearTimeout(timer); resolve(j);\n            }, function (e) {\n                if (done) return;\n                done = true; clearTimeout(timer); reject(e);\n            });\n        }, function (e) {\n            if (done) return;\n            done = true; clearTimeout(timer); reject(e);\n        });\n    });\n}\n\n// The ONLY weather source: the Top Off snapshot stored in the greeting Worker.\n// No other weather service is called by the greeting page.\nfunction fetchTopOffSync() {\n    if (!CFG.syncURL || !CFG.syncKey) return Promise.reject(new Error(\"no sync config\"));\n    return fetchJSON(CFG.syncURL, { headers: { \"Authorization\": \"Bearer \" + CFG.syncKey } }, 8000).then(function (root) {\n        if (!root || root.valid !== true) throw new Error(\"snapshot invalid\");\n        var tempC = Number(root.temperatureC);\n        if (!isFinite(tempC) || tempC < -100 || tempC > 100) throw new Error(\"bad temperature\");\n        var h = new Date().getHours();\n        var isDay = (typeof root.daylight === \"boolean\") ? root.daylight : (h >= 6 && h < 19);\n        return {\n            temp: Math.round(tempC),\n            icon: topOffIcon(root.conditionId, root.condition, isDay),\n            lastKnown: root.lastKnown === true,\n            forecast: root.isForecast === true\n        };\n    });\n}\n\nfunction tick() {\n    try {\n        var now = Date.now();\n        if (CFG.showTemp && !syncBusy && now >= nextSyncAt) {\n            syncBusy = true;\n            nextSyncAt = now + SYNC_POLL_MS;\n            fetchTopOffSync().then(function (s) {\n                syncBusy = false;\n                syncLastOkMs = Date.now();\n                lastSyncText = hhmmss();\n                lastErr = \"\";\n                lastStatus = \"topoff-sync \" + s.temp + \"\\u00B0C\" + (s.lastKnown ? \" (last known)\" : \"\") + (s.forecast ? \" (forecast)\" : \"\");\n                setUpdated(new Date());\n                applyWeather(s);\n            }, function (e) {\n                syncBusy = false;\n                lastErr = \"sync \" + (e && e.message ? e.message : e);\n                // Fallback = keep the last known Top Off snapshot already shown.\n                lastStatus = weatherData\n                    ? (\"sync failed \\u00b7 keeping last \" + weatherData.temp + \"\\u00B0C\")\n                    : \"sync failed \\u00b7 no weather yet\";\n                updateDebug();\n            });\n        }\n        render();\n    } catch (e) {\n        log(\"tick error: \" + e);\n    }\n}\n\nfunction wake() {\n    var now = Date.now();\n    if (now - lastWakeMs < 4000) return;\n    lastWakeMs = now;\n    nextSyncAt = 0;\n    tick();\n}\n\ndocument.addEventListener(\"visibilitychange\", function () { if (!document.hidden) wake(); });\nwindow.addEventListener(\"focus\", wake);\nwindow.addEventListener(\"pageshow\", wake);\nwindow.addEventListener(\"online\", wake);\n\ntick();\nsetInterval(tick, TICK_MS);\nlog(\"page started: \" + JSON.stringify({ name: CFG.name, x: CFG.posX, y: CFG.posY, font: CFG.fontSize, sync: !!CFG.syncURL, debug: !!CFG.debug }));\n})();\n</script>\n</body></html>\n";
    var DEFAULT_DEBUG = false;

    function say(m) { try { log(String(m)); } catch (e) {} }
    function cls(n) { try { return r_class(n); } catch (e) { return 0; } }
    function isPtr(v) { return v !== null && v !== undefined && v !== 0 && v !== "0" && v !== "0x0"; }
    function ns(s) { try { return r_nsstr(String(s)); } catch (e) { return 0; } }
    // msg = background-thread call (safe for Foundation only).
    function msg(obj, sel, a1, a2, a3, a4) {
        if (!isPtr(obj)) return 0;
        try { return r_msg2(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; }
    }
    // msgM = main-thread call. ALL UIKit / WebKit work must go through this.
    function msgM(obj, sel, a1, a2, a3, a4) {
        if (!isPtr(obj)) return 0;
        try { return r_msg2_main(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; }
    }
    function responds(obj, sel) {
        if (!isPtr(obj)) return false;
        try { return typeof r_responds === "function" ? r_responds(obj, sel) != 0 : false; } catch (e) { return false; }
    }
    function intVal(v) {
        if (typeof v === "string") {
            var n = parseInt(v, 16);
            return isFinite(n) ? (n | 0) : 0;
        }
        var m = Number(v);
        return isFinite(m) ? (m | 0) : 0;
    }
    function num(n) {
        var v = msg(cls("NSNumber"), "numberWithInt:", n | 0);
        return isPtr(v) ? v : 0;
    }
    function trim(s) { return String(s == null ? "" : s).replace(/^\s+|\s+$/g, ""); }
    function prefStr(k, d) {
        var s = "";
        try { s = trim(r_pref_str(k)); } catch (e) {}
        return s === "" ? d : s;
    }
    function prefNum(k, d) {
        var v = Number(prefStr(k, ""));
        return isFinite(v) ? v : d;
    }
    function prefBool(k, d) {
        var s = prefStr(k, "").toLowerCase();
        if (s === "") return d;
        return !(s === "0" || s === "false" || s === "no");
    }

    // QuickLoader prepends the Settings values as top-level vars (posX, posY,
    // userName, showTemp, weatherPlace, textColor). Use those first; fall back to
    // saved prefs/defaults only if a var is missing.
    var cfgPosX = (typeof posX !== "undefined" && isFinite(Number(posX))) ? Number(posX) : prefNum("posX", 40);
    var cfgPosY = (typeof posY !== "undefined" && isFinite(Number(posY))) ? Number(posY) : prefNum("posY", 19.79);
    var cfgFontSize = (typeof fontSize !== "undefined" && isFinite(Number(fontSize)))
        ? Number(fontSize) : prefNum("fontSize", 21.95);
    cfgFontSize = Math.max(8, Math.min(120, cfgFontSize));
    var cfgName = (typeof userName !== "undefined" && userName !== null) ? trim(userName) : prefStr("userName", "");
    var cfgShowTemp = (typeof showTemp !== "undefined")
        ? !(showTemp === false || showTemp === 0 || String(showTemp).toLowerCase() === "false" || String(showTemp) === "0")
        : prefBool("showTemp", true);
    var cfgColor = (typeof textColor !== "undefined" && trim(textColor) !== "")
        ? trim(textColor) : prefStr("textColor", "#FFFFFF");
    var cfgSyncURL = (typeof syncURL !== "undefined" && syncURL !== null) ? trim(syncURL) : prefStr("syncURL", "");
    var cfgSyncKey = (typeof syncKey !== "undefined" && syncKey !== null) ? trim(syncKey) : prefStr("syncKey", "");
    var cfgDebug = (typeof debug !== "undefined")
        ? !(debug === false || debug === 0 || String(debug).toLowerCase() === "false" || String(debug) === "0")
        : prefBool("debug", DEFAULT_DEBUG);
    var cfgShowUpdated = (typeof showUpdated !== "undefined")
        ? !(showUpdated === false || showUpdated === 0 || String(showUpdated).toLowerCase() === "false" || String(showUpdated) === "0")
        : prefBool("showUpdated", true);
    var cfgUpdatedRight = (typeof updatedRight !== "undefined" && isFinite(Number(updatedRight)))
        ? Number(updatedRight) : prefNum("updatedRight", 98.52);
    var cfgUpdatedBottom = (typeof updatedBottom !== "undefined" && isFinite(Number(updatedBottom)))
        ? Number(updatedBottom) : prefNum("updatedBottom", 17.42);

    // Worker origin: baseURL for the page so its /v1/snapshot GET is same-origin.
    var m = /^(https?:\/\/[^\/]+)/.exec(cfgSyncURL);
    var originStr = m ? m[1] : "https://topoff-vico-greeting.alberto-houtmann.workers.dev";
    var baseURLStr = originStr + "/";

    var cfg = {
        name: cfgName,
        posX: cfgPosX,
        posY: cfgPosY,
        fontSize: cfgFontSize,
        color: cfgColor,
        showTemp: cfgShowTemp,
        showUpdated: cfgShowUpdated,
        updatedRight: cfgUpdatedRight,
        updatedBottom: cfgUpdatedBottom,
        syncURL: cfgSyncURL,
        syncKey: cfgSyncKey,
        debug: cfgDebug
    };
    var pageHTML = "";
    var htmlPtr = 0, basePtr = 0;
    function buildPageHTML() {
        var cfgJson = JSON.stringify(cfg).replace(/</g, "\\u003c");
        return HTML_TEMPLATE.split("__CONFIG_JSON__").join(cfgJson);
    }
    // Build the page string and base URL in SpringBoard once and share them
    // between Home Screen windows (the big HTML string is written in 80-byte
    // Duo chunks, so doing it once saves ~180 remote calls per extra window).
    function preparePage() {
        if (!isPtr(htmlPtr)) {
            if (!pageHTML) pageHTML = buildPageHTML();
            htmlPtr = ns(pageHTML);
            say("[GreetingWV] page string prepared: html " + pageHTML.length + " chars, ptr=" + (isPtr(htmlPtr) ? "ok" : "nil"));
        }
        if (!isPtr(basePtr)) basePtr = msg(cls("NSURL"), "URLWithString:", ns(baseURLStr));
        return isPtr(htmlPtr) && isPtr(basePtr);
    }
    say("[GreetingWV] config: name=" + cfgName + " x=" + cfgPosX + " y=" + cfgPosY + " font=" + cfgFontSize +
        " showTemp=" + (cfgShowTemp ? 1 : 0) + " showUpdated=" + (cfgShowUpdated ? 1 : 0) +
        " updatedRight=" + cfgUpdatedRight + " updatedBottom=" + cfgUpdatedBottom +
        " sync=" + (cfgSyncURL ? 1 : 0) + " debug=" + (cfgDebug ? 1 : 0) + " base=" + baseURLStr);

    // --- Find Home Screen windows (same approach as the UILabel script) ------
    function objcStr(p, max) {
        if (!isPtr(p)) return "";
        var len = intVal(msgM(p, "length"));
        if (!(len > 0)) return "";
        var n = Math.min(len, max || 100);
        var out = "";
        for (var i = 0; i < n; i++) {
            out += String.fromCharCode(intVal(msgM(p, "characterAtIndex:", i)) & 0xffff);
        }
        return out;
    }
    function classDescOf(o) {
        var c = msgM(o, "class");
        return isPtr(c) ? objcStr(msgM(c, "description"), 80) : "";
    }
    var homeWindowClass = 0;
    function getHomeWindowClass() {
        if (!isPtr(homeWindowClass)) homeWindowClass = cls("SBHomeScreenWindow");
        return homeWindowClass;
    }
    var windowClassCache = {};
    function looksLikeHomeScreenName(name) {
        var low = String(name).toLowerCase();
        if (low.indexOf("homescreen") === -1) return false;
        if (low.indexOf("backdrop") !== -1 || low.indexOf("wallpaper") !== -1) return false;
        return true;
    }
    function homeInfoForWindow(w) {
        var key = String(w);
        var info = windowClassCache[key];
        if (info) return info;
        var hc = getHomeWindowClass();
        if (isPtr(hc)) {
            var isHome = intVal(msgM(w, "isKindOfClass:", hc)) !== 0;
            info = { home: isHome, cls: "", rvcCls: "" };
        } else {
            var wCls = classDescOf(w);
            var home = looksLikeHomeScreenName(wCls);
            var rvcCls = "";
            if (!home) {
                var rvc = msgM(w, "rootViewController");
                if (isPtr(rvc)) {
                    rvcCls = classDescOf(rvc);
                    home = looksLikeHomeScreenName(rvcCls);
                }
            }
            info = { home: home, cls: wCls, rvcCls: rvcCls };
        }
        windowClassCache[key] = info;
        return info;
    }
    function listHomeWindows(logDetails) {
        var app = msgM(cls("UIApplication"), "sharedApplication");
        var winArr = msgM(app, "windows");
        var cnt = isPtr(winArr) ? intVal(msgM(winArr, "count")) : 0;
        if (logDetails) say("[GreetingWV] windows=" + cnt);
        var list = [];
        for (var wi = 0; wi < cnt; wi++) {
            var w = msgM(winArr, "objectAtIndex:", wi);
            if (!isPtr(w)) continue;
            var info = homeInfoForWindow(w);
            if (!info.home) continue;
            if (logDetails) {
                var clsName = info.cls || classDescOf(w);
                say("[GreetingWV] home window[" + wi + "] class=" + clsName);
            }
            list.push(w);
        }
        if (logDetails) say("[GreetingWV] home windows=" + list.length);
        return { windows: list, total: cnt };
    }

    var winInfo = listHomeWindows(true);
    var homeWindows = winInfo.windows;
    if (!homeWindows.length) { say("[GreetingWV] ERROR: no Home Screen window"); return; }

    // --- WKWebView inside SpringBoard ----------------------------------------
    var wkCls = 0;
    function ensureWKWebViewClass() {
        if (isPtr(wkCls)) return wkCls;
        wkCls = cls("WKWebView");
        if (isPtr(wkCls)) return wkCls;
        say("[GreetingWV] WKWebView class not loaded yet — loading WebKit.framework");
        var bundle = msg(cls("NSBundle"), "bundleWithPath:", ns("/System/Library/Frameworks/WebKit.framework"));
        say("[GreetingWV] WebKit bundle=" + (isPtr(bundle) ? "ok" : "nil"));
        if (isPtr(bundle)) {
            var loaded = intVal(msgM(bundle, "load"));
            say("[GreetingWV] WebKit load=" + loaded);
        }
        wkCls = cls("WKWebView");
        say("[GreetingWV] WKWebView class after load=" + (isPtr(wkCls) ? "ok" : "missing"));
        return wkCls;
    }

    function removeOld(container) {
        var removed = 0;
        var oldWv = msgM(container, "viewWithTag:", TAG_WEBVIEW);
        if (isPtr(oldWv)) { msgM(oldWv, "removeFromSuperview"); removed++; }
        var olderWv = msgM(container, "viewWithTag:", TAG_WEBVIEW_OLD);
        if (isPtr(olderWv)) { msgM(olderWv, "removeFromSuperview"); removed++; }
        var oldLb = msgM(container, "viewWithTag:", TAG_LABEL);
        if (isPtr(oldLb)) { msgM(oldLb, "removeFromSuperview"); removed++; }
        return removed;
    }

    // The cover display's WebView is hidden whenever the phone is unfolded.
    // WebKit may App-Nap hidden pages (lower priority -> jetsam can reclaim the
    // page, leaving a blank WebView when folded back). Turn off hidden-page
    // suppression / timer throttling through the private WKPreferences setters
    // when present so the cover page keeps running like the inner one.
    function applyBackgroundPrefs(wc) {
        try {
            var prefs = msgM(wc, "preferences");
            if (!isPtr(prefs)) return;
            var priv = [
                "_setPageVisibilityBasedProcessSuppressionEnabled:",
                "_setHiddenPageDOMTimerThrottlingEnabled:",
                "_setHiddenPageDOMTimerThrottlingAutoIncreases:"
            ];
            var applied = 0;
            for (var i = 0; i < priv.length; i++) {
                if (responds(prefs, priv[i])) {
                    msgM(prefs, priv[i], 0);
                    applied++;
                }
            }
            say("[GreetingWV] background keep-alive prefs applied=" + applied + "/" + priv.length);
        } catch (e) {
            say("[GreetingWV] WARN: background prefs failed: " + e);
        }
    }

    function placeWebView(container, quiet) {
        // Re-run fast path: if this window already has our WKWebView, just
        // reload the page into it. No new WebKit view / WebContent process is
        // created and nothing is removed/re-added, so Re-run is quick and light.
        var existing = msgM(container, "viewWithTag:", TAG_WEBVIEW);
        if (isPtr(existing)) {
            var staleLabel = msgM(container, "viewWithTag:", TAG_LABEL);
            if (isPtr(staleLabel)) msgM(staleLabel, "removeFromSuperview");
            if (!preparePage()) {
                say("[GreetingWV] ERROR: page string/base URL could not be prepared");
                return false;
            }
            msgM(container, "bringSubviewToFront:", existing);
            say("[GreetingWV] reusing existing WKWebView (reloading page into it)");
            msgM(existing, "loadHTMLString:baseURL:", htmlPtr, basePtr);
            return isPtr(msgM(existing, "superview"));
        }
        var wk = ensureWKWebViewClass();
        if (!isPtr(wk)) return false;
        var cfgClass = cls("WKWebViewConfiguration");
        if (!isPtr(cfgClass)) {
            say("[GreetingWV] ERROR: WKWebViewConfiguration class missing");
            return false;
        }
        var wc = msgM(msgM(cfgClass, "alloc"), "init");
        if (!isPtr(wc)) { say("[GreetingWV] ERROR: WKWebViewConfiguration init failed"); return false; }
        applyBackgroundPrefs(wc);
        // CGRectZero is passed as the first (8-byte) slot = 0; the bridge
        // zero-fills the rest of the 32-byte frame slot, and the configuration
        // goes in the next slot. Sizing is done with Auto Layout below.
        var wv = msgM(msgM(wk, "alloc"), "initWithFrame:configuration:", 0, wc);
        if (!isPtr(wv)) { say("[GreetingWV] ERROR: WKWebView initWithFrame:configuration: failed"); return false; }
        // Only replace the previous greeting after the new WebView exists, so a
        // failed init leaves the old label/WebView untouched.
        var removed = removeOld(container);
        if (removed > 0) say("[GreetingWV] removed old greeting view(s): " + removed);
        var clear = msgM(cls("UIColor"), "clearColor");
        msgM(wv, "setOpaque:", 0);
        msgM(wv, "setBackgroundColor:", clear);
        if (responds(wv, "setUnderPageBackgroundColor:")) msgM(wv, "setUnderPageBackgroundColor:", clear);
        msgM(wv, "setUserInteractionEnabled:", 0);
        msgM(wv, "setTag:", TAG_WEBVIEW);
        msgM(wv, "setTranslatesAutoresizingMaskIntoConstraints:", 0);
        if (responds(wv, "setAllowsLinkPreview:")) msgM(wv, "setAllowsLinkPreview:", 0);
        var sv = msgM(wv, "scrollView");
        if (isPtr(sv)) {
            msgM(sv, "setBackgroundColor:", clear);
            msgM(sv, "setScrollEnabled:", 0);
            msgM(sv, "setBounces:", 0);
            msgM(sv, "setShowsVerticalScrollIndicator:", 0);
            msgM(sv, "setShowsHorizontalScrollIndicator:", 0);
            if (responds(sv, "setContentInsetAdjustmentBehavior:")) msgM(sv, "setContentInsetAdjustmentBehavior:", 2);
        }
        // Keep the overlay above SpringBoard's own subviews (fold/rotation can
        // re-add or reorder them).
        var layer = msgM(wv, "layer");
        if (isPtr(layer)) msgM(layer, "setValue:forKeyPath:", num(10000), ns("zPosition"));
        msgM(container, "addSubview:", wv);
        // Pin edge-to-edge with VFL constraints (no CGRect/NSValue needed).
        var views = msgM(cls("NSDictionary"), "dictionaryWithObject:forKey:", wv, ns("wv"));
        var h = msgM(cls("NSLayoutConstraint"), "constraintsWithVisualFormat:options:metrics:views:", ns("H:|[wv]|"), 0, 0, views);
        var v = msgM(cls("NSLayoutConstraint"), "constraintsWithVisualFormat:options:metrics:views:", ns("V:|[wv]|"), 0, 0, views);
        var constrained = 0;
        if (isPtr(h)) { msgM(container, "addConstraints:", h); constrained++; }
        if (isPtr(v)) { msgM(container, "addConstraints:", v); constrained++; }
        say("[GreetingWV] constraints=" + constrained + "/2 views=" + (isPtr(views) ? "ok" : "nil"));
        msgM(container, "bringSubviewToFront:", wv);
        if (!preparePage()) {
            say("[GreetingWV] ERROR: page string/base URL could not be prepared");
            return false;
        }
        say("[GreetingWV] loading page (base=" + baseURLStr + ")");
        msgM(wv, "loadHTMLString:baseURL:", htmlPtr, basePtr);
        return isPtr(msgM(wv, "superview"));
    }

    // On Re-run, existing WebViews are reused and reloaded with the new page;
    // new ones are created only on windows that have none (e.g. after respring).
    var placed = 0;
    for (var hi = 0; hi < homeWindows.length; hi++) {
        if (placeWebView(homeWindows[hi], false)) placed++;
        else say("[GreetingWV] WARN: webview not attached on home window[" + hi + "]");
    }
    say("[GreetingWV] " + (placed > 0 ? "SUCCESS" : "ERROR") +
        ": WKWebView greeting placed on " + placed + "/" + homeWindows.length +
        " Home Screen window(s) — page updates itself (no timers in Cyanide)");
})();
