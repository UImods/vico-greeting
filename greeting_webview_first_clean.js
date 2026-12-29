// good_evening_webview.js
// Home-screen time-of-day greeting + Top Off weather in a transparent WKWebView
// hosted by SpringBoard (created through Cyanide QuickLoader -> RemoteCall).
// The page in the WKWebView updates itself: Top Off sync poll every 60 s,
// time-of-day text check every 15 s, WeatherKit (via the greeting Worker) then
// Open-Meteo fallback. Cyanide timers are NOT used, so the Duo session ending
// does not stop updates. Run once after a respring/reboot; Re-run replaces it.
//
//
// @param: text | userName | Name after the greeting (optional) | Vico |
// @param: slider | posY | Vertical position (pt, bigger = lower) | 19.79 | 0-1400
// @param: slider | posX | Horizontal position (pt, bigger = right) | 40 | 0-1400
// @param: slider | fontSize | Font size (pt) | 21.95 | 12-80
// @param: switch | showTemp | Show weather icon and temperature | true
// @param: text | weatherPlace | Weather location (lat,lon) | 38.64123,-75.61104 |
// @param: color | textColor | Text color | #FFFFFF
// @param: text | wkTeam | Team ID (Apple WeatherKit) |  |
// @param: text | wkKeyID | Key ID (Apple WeatherKit) |  |
// @param: text | wkService | Service ID (Apple WeatherKit) |  |
// @param: text | wkKey | .p8 key text (paste whole file) |  |
// @param: text | wkToken | Token (optional, skip if using key) | eyJhbGciOiJFUzI1NiIsImtpZCI6IlBHTU5LNzhXUEoiLCJpZCI6IjdRM1FERDQzVDkuY29tLnZpY28uZ3JlZXRpbmciLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiI3UTNRREQ0M1Q5Iiwic3ViIjoiY29tLnZpY28uZ3JlZXRpbmciLCJpYXQiOjE3OTg1MjE3OTcsImV4cCI6MjExMzg4MTc5N30.aM8vkqnC1ewnrPNyv5-hYjjIBe_RkX0tgBpqAxR1pHNMRDfD319UF4p65yQsJEbtDXJcpYv0o-FzaHLGpvz8pQ |
// @param: text | syncURL | Top Off sync URL (optional) | https://topoff-vico-greeting.alberto-houtmann.workers.dev/v1/snapshot |
// @param: text | syncKey | Top Off sync key (optional) | 1d0ea6c4ddd780b8c05f65664e92a4220f1cf7eb9f325e4bb42147f7844085c7 |
// @param: switch | debug | Show a small web status line for testing | false

(function () {
    "use strict";

    // Tags: same label tag as the old UILabel script so a Re-run removes it,
    // plus our own WKWebView tag.
    var TAG_LABEL = 0x47444556;
    var TAG_WEBVIEW = 0x47445756;

    var HTML_TEMPLATE = "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover\">\n<style>\nhtml,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-text-size-adjust:100%;text-size-adjust:100%;}\n#g{position:absolute;left:40px;top:19.79px;white-space:nowrap;font-family:-apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"SF Pro Display\",\"Helvetica Neue\",Helvetica,Arial,sans-serif;font-size:21.95px;font-weight:400;line-height:normal;color:#FFFFFF;letter-spacing:0;margin:0;padding:0;}\n#dbg{position:absolute;left:8px;right:8px;bottom:10px;text-align:center;font-family:-apple-system,sans-serif;font-size:11px;line-height:1.3;color:rgba(255,255,255,0.92);text-shadow:0 1px 2px rgba(0,0,0,0.85);display:none;white-space:nowrap;overflow:hidden;}\n</style></head>\n<body>\n<div id=\"g\"></div>\n<div id=\"dbg\"></div>\n<script>\n(function () {\n\"use strict\";\nvar CFG = __CONFIG_JSON__;\nvar parts = String(CFG.place || \"38.64123,-75.61104\").split(\",\");\nvar LAT = String(parts[0] || \"\").replace(/^\\s+|\\s+$/g, \"\");\nvar LON = String(parts[1] || \"\").replace(/^\\s+|\\s+$/g, \"\");\nvar el = document.getElementById(\"g\");\nvar dbg = document.getElementById(\"dbg\");\nvar TICK_MS = 15000;\nvar SYNC_POLL_MS = 60000;\nvar SYNC_FALLBACK_MS = 600000;\nvar WEATHER_MS = 900000;\nvar WEATHER_RETRY_MS = 300000;\nvar weatherData = null, weatherPrefix = \"\", weatherSource = \"none\", syncLastOkMs = 0;\nvar latestText = \"\";\nvar nextSyncAt = 0, nextWeatherAt = 0, lastWakeMs = 0;\nvar lastStatus = \"starting\", lastSyncText = \"never\", lastErr = \"\";\nvar fallbackBusy = false, syncBusy = false;\n\nfunction trim(s) { return String(s == null ? \"\" : s).replace(/^\\s+|\\s+$/g, \"\"); }\nfunction pad2(n) { return (n < 10 ? \"0\" : \"\") + n; }\nfunction hhmmss() { var d = new Date(); return pad2(d.getHours()) + \":\" + pad2(d.getMinutes()) + \":\" + pad2(d.getSeconds()); }\nfunction log(s) { try { console.log(\"[GreetingWV] \" + s); } catch (e) {} }\n\n// Times: Morning 5:00-11:59, Afternoon 12:00-16:59,\n// Evening 17:00-20:59, Night 21:00-4:59.\nfunction greetingForHour(hour) {\n    return (hour >= 5 && hour < 12) ? \"Good Morning\"\n         : (hour >= 12 && hour < 17) ? \"Good Afternoon\"\n         : (hour >= 17 && hour < 21) ? \"Good Evening\"\n         : \"Good Night\";\n}\n\n// WMO weather code (Open-Meteo) -> weather icon.\nfunction weatherEmoji(code, isDay) {\n    switch (code) {\n        case 0:  return isDay ? \"\\u2600\\uFE0F\" : \"\\uD83C\\uDF19\";\n        case 1:  return isDay ? \"\\uD83C\\uDF24\\uFE0F\" : \"\\uD83C\\uDF19\";\n        case 2:  return isDay ? \"\\u26C5\" : \"\\u2601\\uFE0F\";\n        case 3:  return \"\\u2601\\uFE0F\";\n        case 45: case 48: return \"\\uD83C\\uDF2B\\uFE0F\";\n        case 51: case 53: case 55: return \"\\uD83C\\uDF26\\uFE0F\";\n        case 56: case 57: return \"\\uD83C\\uDF27\\uFE0F\";\n        case 61: case 63: case 65: return \"\\uD83C\\uDF27\\uFE0F\";\n        case 66: case 67: return \"\\uD83C\\uDF27\\uFE0F\";\n        case 71: case 73: case 75: case 77: return \"\\uD83C\\uDF28\\uFE0F\";\n        case 80: case 81: return \"\\uD83C\\uDF26\\uFE0F\";\n        case 82: return \"\\uD83C\\uDF27\\uFE0F\";\n        case 85: case 86: return \"\\uD83C\\uDF28\\uFE0F\";\n        case 95: case 96: case 99: return \"\\u26C8\\uFE0F\";\n        default: return \"\\u2601\\uFE0F\";\n    }\n}\n\n// Apple WeatherKit conditionCode -> weather icon.\nfunction weatherKitIcon(codeStr, isDay) {\n    switch (String(codeStr || \"\")) {\n        case \"Clear\": return isDay ? \"\\u2600\\uFE0F\" : \"\\uD83C\\uDF19\";\n        case \"MostlyClear\": return isDay ? \"\\uD83C\\uDF24\\uFE0F\" : \"\\uD83C\\uDF19\";\n        case \"PartlyCloudy\": return isDay ? \"\\u26C5\" : \"\\u2601\\uFE0F\";\n        case \"MostlyCloudy\": return isDay ? \"\\uD83C\\uDF25\\uFE0F\" : \"\\u2601\\uFE0F\";\n        case \"Cloudy\": return \"\\u2601\\uFE0F\";\n        case \"Foggy\": case \"Haze\": case \"Smoky\": case \"BlowingDust\": return \"\\uD83C\\uDF2B\\uFE0F\";\n        case \"Breezy\": case \"Windy\": return \"\\uD83C\\uDF2C\\uFE0F\";\n        case \"Drizzle\": case \"FreezingDrizzle\": case \"SunShowers\": return \"\\uD83C\\uDF26\\uFE0F\";\n        case \"Rain\": case \"HeavyRain\": case \"FreezingRain\": return \"\\uD83C\\uDF27\\uFE0F\";\n        case \"Flurries\": case \"SunFlurries\": case \"Sleet\": case \"WintryMix\": case \"Hail\": return \"\\uD83C\\uDF28\\uFE0F\";\n        case \"Snow\": case \"HeavySnow\": case \"BlowingSnow\": case \"Blizzard\": return \"\\u2744\\uFE0F\";\n        case \"IsolatedThunderstorms\": case \"ScatteredThunderstorms\": case \"Thunderstorms\": case \"StrongStorms\": return \"\\u26C8\\uFE0F\";\n        case \"TropicalStorm\": case \"Hurricane\": return \"\\uD83C\\uDF00\";\n        case \"Hot\": return \"\\u2600\\uFE0F\";\n        case \"Frigid\": return \"\\u2744\\uFE0F\";\n        default: return \"\\u2601\\uFE0F\";\n    }\n}\n\n// Top Off snapshot condition (conditionId, fallback condition text) -> icon.\nfunction topOffIcon(conditionId, conditionText, isDay) {\n    var key = String(conditionId || \"\").toLowerCase().replace(/[^a-z]/g, \"\");\n    var text = String(conditionText || \"\").toLowerCase();\n    if (!key) {\n        if (text.indexOf(\"thunder\") !== -1 || text.indexOf(\"storm\") !== -1) key = \"thunderstorms\";\n        else if (text.indexOf(\"blizzard\") !== -1 || text.indexOf(\"flurr\") !== -1 || text.indexOf(\"snow\") !== -1) key = \"snow\";\n        else if (text.indexOf(\"sleet\") !== -1 || text.indexOf(\"wintry\") !== -1 || text.indexOf(\"hail\") !== -1) key = \"sleet\";\n        else if (text.indexOf(\"freezing rain\") !== -1) key = \"freezingrain\";\n        else if (text.indexOf(\"drizzle\") !== -1) key = \"drizzle\";\n        else if (text.indexOf(\"rain\") !== -1 || text.indexOf(\"shower\") !== -1) key = \"rain\";\n        else if (text.indexOf(\"fog\") !== -1 || text.indexOf(\"haze\") !== -1 || text.indexOf(\"smoke\") !== -1) key = \"foggy\";\n        else if (text.indexOf(\"wind\") !== -1 || text.indexOf(\"breez\") !== -1) key = \"windy\";\n        else if (text.indexOf(\"partly\") !== -1) key = \"partlycloudy\";\n        else if (text.indexOf(\"mostly cloudy\") !== -1) key = \"mostlycloudy\";\n        else if (text.indexOf(\"cloud\") !== -1 || text.indexOf(\"overcast\") !== -1) key = \"cloudy\";\n        else if (text.indexOf(\"mostly sunny\") !== -1 || text.indexOf(\"mostly clear\") !== -1) key = \"mostlyclear\";\n        else if (text.indexOf(\"sunny\") !== -1 || text.indexOf(\"clear\") !== -1) key = \"clear\";\n    }\n    switch (key) {\n        case \"clear\": return isDay ? \"\\u2600\\uFE0F\" : \"\\uD83C\\uDF19\";\n        case \"mostlyclear\": return isDay ? \"\\uD83C\\uDF24\\uFE0F\" : \"\\uD83C\\uDF19\";\n        case \"partlycloudy\": return isDay ? \"\\u26C5\" : \"\\u2601\\uFE0F\";\n        case \"mostlycloudy\": return isDay ? \"\\uD83C\\uDF25\\uFE0F\" : \"\\u2601\\uFE0F\";\n        case \"cloudy\": case \"overcast\": return \"\\u2601\\uFE0F\";\n        case \"foggy\": case \"haze\": case \"smoky\": case \"blowingdust\": return \"\\uD83C\\uDF2B\\uFE0F\";\n        case \"breezy\": case \"windy\": return \"\\uD83C\\uDF2C\\uFE0F\";\n        case \"drizzle\": case \"freezingdrizzle\": case \"sunshowers\": return \"\\uD83C\\uDF26\\uFE0F\";\n        case \"rain\": case \"heavyrain\": case \"freezingrain\": return \"\\uD83C\\uDF27\\uFE0F\";\n        case \"flurries\": case \"sunflurries\": case \"sleet\": case \"wintrymix\": case \"hail\": return \"\\uD83C\\uDF28\\uFE0F\";\n        case \"snow\": case \"heavysnow\": case \"blowingsnow\": case \"blizzard\": return \"\\u2744\\uFE0F\";\n        case \"isolatedthunderstorms\": case \"scatteredthunderstorms\": case \"thunderstorms\": case \"strongstorms\": return \"\\u26C8\\uFE0F\";\n        case \"tropicalstorm\": case \"hurricane\": return \"\\uD83C\\uDF00\";\n        case \"hot\": return \"\\u2600\\uFE0F\";\n        case \"frigid\": return \"\\u2744\\uFE0F\";\n        default: return \"\\u2601\\uFE0F\";\n    }\n}\n\nfunction updateDebug() {\n    if (!dbg || !CFG.debug) return;\n    dbg.style.display = \"block\";\n    dbg.textContent = \"webview ok \\u00b7 \" + hhmmss() + \" \\u00b7 \" + lastStatus + \" \\u00b7 sync \" + lastSyncText + (lastErr ? \" \\u00b7 err \" + lastErr : \"\");\n}\n\nfunction buildText() {\n    var g = greetingForHour(new Date().getHours());\n    if (CFG.name) g = g + \", \" + CFG.name;\n    return weatherPrefix + g;\n}\n\nfunction render() {\n    var t = buildText();\n    if (t !== latestText || !el.textContent) {\n        latestText = t;\n        el.textContent = t;\n    }\n    updateDebug();\n}\n\nfunction applyWeather(w, source) {\n    weatherData = { icon: w.icon, temp: w.temp, source: source };\n    weatherPrefix = w.icon + \" \" + w.temp + \"\\u00B0 \";\n    weatherSource = source;\n    render();\n}\n\nfunction fetchJSON(url, opts, timeoutMs) {\n    return new Promise(function (resolve, reject) {\n        var ctl = (typeof AbortController !== \"undefined\") ? new AbortController() : null;\n        var done = false;\n        var timer = setTimeout(function () {\n            if (done) return;\n            done = true;\n            if (ctl) { try { ctl.abort(); } catch (e) {} }\n            reject(new Error(\"timeout\"));\n        }, timeoutMs || 8000);\n        var o = { cache: \"no-store\" };\n        if (opts) for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) o[k] = opts[k];\n        if (ctl) o.signal = ctl.signal;\n        fetch(url, o).then(function (r) {\n            if (!r.ok) { if (!done) { done = true; clearTimeout(timer); reject(new Error(\"HTTP \" + r.status)); } return null; }\n            return r.json().then(function (j) {\n                if (done) return;\n                done = true; clearTimeout(timer); resolve(j);\n            }, function (e) {\n                if (done) return;\n                done = true; clearTimeout(timer); reject(e);\n            });\n        }, function (e) {\n            if (done) return;\n            done = true; clearTimeout(timer); reject(e);\n        });\n    });\n}\n\nfunction fetchTopOffSync() {\n    if (!CFG.syncURL || !CFG.syncKey) return Promise.reject(new Error(\"no sync config\"));\n    return fetchJSON(CFG.syncURL, { headers: { \"Authorization\": \"Bearer \" + CFG.syncKey } }, 8000).then(function (root) {\n        if (!root || root.valid !== true) throw new Error(\"snapshot invalid\");\n        var tempC = Number(root.temperatureC);\n        if (!isFinite(tempC) || tempC < -100 || tempC > 100) throw new Error(\"bad temperature\");\n        var validUntil = Number(root.validUntil) || 0;\n        var nowS = Math.floor(Date.now() / 1000);\n        if (validUntil > 0 && validUntil + 120 < nowS) throw new Error(\"snapshot stale\");\n        var h = new Date().getHours();\n        var isDay = (typeof root.daylight === \"boolean\") ? root.daylight : (h >= 6 && h < 19);\n        return { temp: Math.round(tempC), icon: topOffIcon(root.conditionId, root.condition, isDay) };\n    });\n}\n\n// WeatherKit goes through the greeting Worker (/v1/weatherkit): the browser\n// cannot call weatherkit.apple.com directly and the Worker keeps the token.\nfunction fetchWeatherKit() {\n    var url = CFG.weatherURL + \"?lat=\" + encodeURIComponent(LAT) + \"&lon=\" + encodeURIComponent(LON);\n    return fetchJSON(url, { headers: { \"Authorization\": \"Bearer \" + CFG.syncKey } }, 8000).then(function (root) {\n        if (!root || typeof root.temperatureC !== \"number\" || typeof root.conditionCode !== \"string\") throw new Error(\"bad weatherkit response\");\n        return { temp: Math.round(root.temperatureC), icon: weatherKitIcon(root.conditionCode, root.daylight === true), source: \"weatherkit-fallback\" };\n    });\n}\n\nfunction fetchOpenMeteo() {\n    var url = \"https://api.open-meteo.com/v1/forecast?latitude=\" + encodeURIComponent(LAT) + \"&longitude=\" + encodeURIComponent(LON) + \"&current=temperature_2m,weather_code,is_day&temperature_unit=celsius&forecast_days=1\";\n    return fetchJSON(url, {}, 8000).then(function (root) {\n        var cur = root && root.current;\n        if (!cur || typeof cur.temperature_2m !== \"number\") throw new Error(\"bad open-meteo response\");\n        return { temp: Math.round(cur.temperature_2m), icon: weatherEmoji(Number(cur.weather_code), Number(cur.is_day) !== 0), source: \"open-meteo-fallback\" };\n    });\n}\n\nfunction refreshFallback() {\n    if (fallbackBusy) return;\n    fallbackBusy = true;\n    nextWeatherAt = Date.now() + WEATHER_RETRY_MS;\n    lastStatus = \"sync unavailable \\u00b7 trying fallback\";\n    updateDebug();\n    fetchWeatherKit().then(null, function (e1) {\n        lastErr = \"wk \" + (e1 && e1.message ? e1.message : e1);\n        return fetchOpenMeteo();\n    }).then(function (w) {\n        fallbackBusy = false;\n        lastErr = \"\";\n        applyWeather(w, w.source);\n        nextWeatherAt = Date.now() + WEATHER_MS;\n        lastStatus = w.source + \" \" + w.temp + \"\\u00B0C\";\n        updateDebug();\n    }, function (e2) {\n        fallbackBusy = false;\n        lastErr = lastErr + \" / om \" + (e2 && e2.message ? e2.message : e2);\n        lastStatus = \"no weather\";\n        updateDebug();\n    });\n}\n\nfunction tick() {\n    try {\n        var now = Date.now();\n        if (CFG.showTemp && !syncBusy && now >= nextSyncAt) {\n            syncBusy = true;\n            nextSyncAt = now + SYNC_POLL_MS;\n            fetchTopOffSync().then(function (s) {\n                syncBusy = false;\n                syncLastOkMs = Date.now();\n                lastSyncText = hhmmss();\n                lastErr = \"\";\n                lastStatus = \"topoff-sync \" + s.temp + \"\\u00B0C\";\n                applyWeather(s, \"topoff-sync\");\n            }, function (e) {\n                syncBusy = false;\n                lastErr = \"sync \" + (e && e.message ? e.message : e);\n                updateDebug();\n                if (now >= nextWeatherAt && (syncLastOkMs === 0 || now - syncLastOkMs > SYNC_FALLBACK_MS)) {\n                    refreshFallback();\n                }\n            });\n        }\n        render();\n    } catch (e) {\n        log(\"tick error: \" + e);\n    }\n}\n\nfunction wake() {\n    var now = Date.now();\n    if (now - lastWakeMs < 4000) return;\n    lastWakeMs = now;\n    nextSyncAt = 0;\n    tick();\n}\n\ndocument.addEventListener(\"visibilitychange\", function () { if (!document.hidden) wake(); });\nwindow.addEventListener(\"focus\", wake);\nwindow.addEventListener(\"pageshow\", wake);\nwindow.addEventListener(\"online\", wake);\n\ntick();\nsetInterval(tick, TICK_MS);\nlog(\"page started: \" + JSON.stringify({ name: CFG.name, x: CFG.posX, y: CFG.posY, font: CFG.fontSize, sync: !!CFG.syncURL, debug: !!CFG.debug }));\n})();\n</script>\n</body></html>\n";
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
    var cfgPlace = (typeof weatherPlace !== "undefined" && trim(weatherPlace) !== "")
        ? trim(weatherPlace) : prefStr("weatherPlace", "38.64123,-75.61104");
    var cfgColor = (typeof textColor !== "undefined" && trim(textColor) !== "")
        ? trim(textColor) : prefStr("textColor", "#FFFFFF");
    var cfgSyncURL = (typeof syncURL !== "undefined" && syncURL !== null) ? trim(syncURL) : prefStr("syncURL", "");
    var cfgSyncKey = (typeof syncKey !== "undefined" && syncKey !== null) ? trim(syncKey) : prefStr("syncKey", "");
    var cfgDebug = (typeof debug !== "undefined")
        ? !(debug === false || debug === 0 || String(debug).toLowerCase() === "false" || String(debug) === "0")
        : prefBool("debug", DEFAULT_DEBUG);

    // Worker origin: baseURL for the page (so /v1/snapshot is same-origin) and
    // the default WeatherKit fallback URL.
    var m = /^(https?:\/\/[^\/]+)/.exec(cfgSyncURL);
    var originStr = m ? m[1] : "https://topoff-vico-greeting.alberto-houtmann.workers.dev";
    var baseURLStr = originStr + "/";
    var cfgWeatherURL = originStr + "/v1/weatherkit";

    var cfg = {
        name: cfgName,
        posX: cfgPosX,
        posY: cfgPosY,
        fontSize: cfgFontSize,
        color: cfgColor,
        showTemp: cfgShowTemp,
        place: cfgPlace,
        syncURL: cfgSyncURL,
        syncKey: cfgSyncKey,
        weatherURL: cfgWeatherURL,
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
        " showTemp=" + (cfgShowTemp ? 1 : 0) + " sync=" + (cfgSyncURL ? 1 : 0) + " debug=" + (cfgDebug ? 1 : 0) +
        " base=" + baseURLStr);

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
        var oldLb = msgM(container, "viewWithTag:", TAG_LABEL);
        if (isPtr(oldLb)) { msgM(oldLb, "removeFromSuperview"); removed++; }
        return removed;
    }

    function placeWebView(container, quiet) {
        var wk = ensureWKWebViewClass();
        if (!isPtr(wk)) return false;
        var cfgClass = cls("WKWebViewConfiguration");
        if (!isPtr(cfgClass)) {
            say("[GreetingWV] ERROR: WKWebViewConfiguration class missing");
            return false;
        }
        var wc = msgM(msgM(cfgClass, "alloc"), "init");
        if (!isPtr(wc)) { say("[GreetingWV] ERROR: WKWebViewConfiguration init failed"); return false; }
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

    // On Re-run, fresh WebViews replace old ones so changed settings apply.
    var placed = 0;
    for (var hi = 0; hi < homeWindows.length; hi++) {
        if (placeWebView(homeWindows[hi], false)) placed++;
        else say("[GreetingWV] WARN: webview not attached on home window[" + hi + "]");
    }
    say("[GreetingWV] " + (placed > 0 ? "SUCCESS" : "ERROR") +
        ": WKWebView greeting placed on " + placed + "/" + homeWindows.length +
        " Home Screen window(s) — page updates itself (no timers in Cyanide)");
})();
