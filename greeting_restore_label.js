// good_evening_restore_label.js
// Home-screen time-of-day greeting + current weather for Cyanide's QuickLoader.
// Runs inside SpringBoard through Cyanide's RemoteCall JavaScript bridge.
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

(function () {
    "use strict";

    // Fixed tag so re-running replaces our previous label.
    var TAG = 0x47444556;

    function say(m) { try { log(String(m)); } catch (e) {} }
    function cls(n) { try { return r_class(n); } catch (e) { return 0; } }
    function isPtr(v) { return v !== null && v !== undefined && v !== 0 && v !== "0" && v !== "0x0"; }
    function ns(s) { try { return r_nsstr(String(s)); } catch (e) { return 0; } }
    // msg = background-thread call (safe for network/Foundation only).
    function msg(obj, sel, a1, a2, a3, a4) {
        if (!isPtr(obj)) return 0;
        try { return r_msg2(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; }
    }
    // msgM = main-thread call. ALL UIKit work must go through this.
    function msgM(obj, sel, a1, a2, a3, a4) {
        if (!isPtr(obj)) return 0;
        try { return r_msg2_main(obj, sel, a1 || 0, a2 || 0, a3 || 0, a4 || 0); } catch (e) { return 0; }
    }
    function responds(obj, sel) {
        if (!isPtr(obj)) return false;
        try { return typeof r_responds === "function" ? r_responds(obj, sel) != 0 : true; } catch (e) { return false; }
    }
    // r_msg2 returns x0 as a hex string like "0x...". Scalar returns are
    // converted back to signed 32-bit for comparisons.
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
    // CGFloat/double arguments (UIFont size, timeoutInterval) cannot be sent as
    // JS numbers through the 64-bit bridge. Pass the IEEE-754 bit pattern as a
    // hex string instead: js_to_uint64() parses strings base 16, and
    // NSInvocation copies the 8 bytes straight into the double argument.
    function doubleBits(n) {
        var buf = new ArrayBuffer(8);
        var dv = new DataView(buf);
        dv.setFloat64(0, Number(n), false);
        var hi = dv.getUint32(0, false).toString(16);
        var lo = dv.getUint32(4, false).toString(16);
        while (hi.length < 8) hi = "0" + hi;
        while (lo.length < 8) lo = "0" + lo;
        return "0x" + hi + lo;
    }
    function trim(s) { return String(s == null ? "" : s).replace(/^\s+|\s+$/g, ""); }
    // r_pref_str returns "" when the key is missing, so every param falls back to its default here.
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
    var cfgPosY = (typeof posY !== "undefined" && isFinite(Number(posY))) ? Number(posY) : prefNum("posY", 25);
    var cfgFontSize = (typeof fontSize !== "undefined" && isFinite(Number(fontSize)))
        ? Number(fontSize) : prefNum("fontSize", 28);
    cfgFontSize = Math.max(8, Math.min(120, cfgFontSize));
    var cfgName = (typeof userName !== "undefined" && userName !== null) ? trim(userName) : prefStr("userName", "");
    var cfgShowTemp = (typeof showTemp !== "undefined")
        ? !(showTemp === false || showTemp === 0 || String(showTemp).toLowerCase() === "false" || String(showTemp) === "0")
        : prefBool("showTemp", true);
    var cfgPlace = (typeof weatherPlace !== "undefined" && trim(weatherPlace) !== "")
        ? trim(weatherPlace) : prefStr("weatherPlace", "38.64123,-75.61104");
    var cfgColor = (typeof textColor !== "undefined" && trim(textColor) !== "")
        ? trim(textColor) : prefStr("textColor", "#FFFFFF");
    var cfgWkTeam = (typeof wkTeam !== "undefined" && wkTeam !== null) ? trim(wkTeam) : prefStr("wkTeam", "");
    var cfgWkKeyID = (typeof wkKeyID !== "undefined" && wkKeyID !== null) ? trim(wkKeyID) : prefStr("wkKeyID", "");
    var cfgWkService = (typeof wkService !== "undefined" && wkService !== null) ? trim(wkService) : prefStr("wkService", "");
    var cfgWkKey = (typeof wkKey !== "undefined" && wkKey !== null) ? trim(wkKey) : prefStr("wkKey", "");
    var cfgWkToken = (typeof wkToken !== "undefined" && wkToken !== null) ? trim(wkToken) : prefStr("wkToken", "");
    var cfgSyncURL = (typeof syncURL !== "undefined" && syncURL !== null) ? trim(syncURL) : prefStr("syncURL", "");
    var cfgSyncKey = (typeof syncKey !== "undefined" && syncKey !== null) ? trim(syncKey) : prefStr("syncKey", "");

    // Times: Morning 5:00-11:59, Afternoon 12:00-16:59,
    // Evening 17:00-20:59, Night 21:00-4:59.
    function greetingForHour(hour) {
        return (hour >= 5 && hour < 12) ? "Good Morning"
             : (hour >= 12 && hour < 17) ? "Good Afternoon"
             : (hour >= 17 && hour < 21) ? "Good Evening"
             : "Good Night";
    }

    // WMO weather code (Open-Meteo) -> weather icon.
    function weatherEmoji(code, isDay) {
        switch (code) {
            case 0:  return isDay ? "\u2600\uFE0F" : "\uD83C\uDF19";          // clear: sun / moon
            case 1:  return isDay ? "\uD83C\uDF24\uFE0F" : "\uD83C\uDF19";    // mainly clear
            case 2:  return isDay ? "\u26C5" : "\u2601\uFE0F";                // partly cloudy
            case 3:  return "\u2601\uFE0F";                                    // overcast
            case 45: case 48: return "\uD83C\uDF2B\uFE0F";                     // fog
            case 51: case 53: case 55: return "\uD83C\uDF26\uFE0F";           // drizzle
            case 56: case 57: return "\uD83C\uDF27\uFE0F";                     // freezing drizzle
            case 61: case 63: case 65: return "\uD83C\uDF27\uFE0F";           // rain
            case 66: case 67: return "\uD83C\uDF27\uFE0F";                     // freezing rain
            case 71: case 73: case 75: case 77: return "\uD83C\uDF28\uFE0F"; // snow
            case 80: case 81: return "\uD83C\uDF26\uFE0F";                     // rain showers
            case 82: return "\uD83C\uDF27\uFE0F";                              // heavy rain showers
            case 85: case 86: return "\uD83C\uDF28\uFE0F";                     // snow showers
            case 95: case 96: case 99: return "\u26C8\uFE0F";                  // thunderstorm
            default: return "\u2601\uFE0F";
        }
    }

    // Round an NSNumber (possibly fractional, e.g. 5.7) to the nearest integer.
    // NSNumber.doubleValue returns in d0, which the bridge does not expose, so
    // round through NSDecimalNumber using the number's stringValue.
    function roundNumber(numPtr) {
        var raw = intVal(msg(numPtr, "intValue"));
        var s = msg(numPtr, "stringValue");
        if (!isPtr(s)) return raw;
        var decCls = cls("NSDecimalNumber");
        var d = msg(decCls, "decimalNumberWithString:", s);
        if (!isPtr(d)) return raw;
        var negative = intVal(msg(s, "hasPrefix:", ns("-"))) !== 0;
        var half = msg(decCls, "decimalNumberWithString:", ns(negative ? "-0.5" : "0.5"));
        if (!isPtr(half)) return raw;
        var rounded = msg(d, "decimalNumberByAdding:", half);
        if (!isPtr(rounded)) return raw;
        return intVal(msg(rounded, "intValue"));
    }

    function fetchWeather(place) {
        var p = place.split(",");
        var lat = Number(trim(p[0]));
        var lon = Number(trim(p[1]));
        if (!isFinite(lat) || !isFinite(lon)) {
            say("[Greeting] bad weatherPlace: " + place);
            return null;
        }
        var urlStr = "https://api.open-meteo.com/v1/forecast?latitude=" + lat +
                     "&longitude=" + lon +
                     "&current=temperature_2m,weather_code,is_day" +
                     "&temperature_unit=celsius&forecast_days=1";
        var url = msg(cls("NSURL"), "URLWithString:", ns(urlStr));
        if (!isPtr(url)) { say("[Greeting] URL failed"); return null; }
        // 5 s timeout keeps a stalled fallback inside QuickLoader's 15 s budget.
        var req = msg(msg(cls("NSMutableURLRequest"), "alloc"), "initWithURL:cachePolicy:timeoutInterval:",
                      url, 1, doubleBits(5));
        if (!isPtr(req)) { say("[Greeting] weather request alloc failed"); return null; }
        msg(req, "setHTTPMethod:", ns("GET"));
        var data = msg(cls("NSURLConnection"), "sendSynchronousRequest:returningResponse:error:", req, 0, 0);
        if (!isPtr(data)) { say("[Greeting] weather download failed (no internet?)"); return null; }
        var root = msg(cls("NSJSONSerialization"), "JSONObjectWithData:options:error:", data, 0, 0, 0);
        if (!isPtr(root)) { say("[Greeting] weather JSON failed"); return null; }
        var cur = msg(root, "objectForKey:", ns("current"));
        var tnum = msg(cur, "objectForKey:", ns("temperature_2m"));
        if (!isPtr(tnum)) { say("[Greeting] no temperature_2m in response"); return null; }
        var tempC = roundNumber(tnum);
        var codeNum = msg(cur, "objectForKey:", ns("weather_code"));
        var code = isPtr(codeNum) ? intVal(msg(codeNum, "intValue")) : 3;
        var dayNum = msg(cur, "objectForKey:", ns("is_day"));
        var isDay = isPtr(dayNum) ? (intVal(msg(dayNum, "intValue")) !== 0) : true;
        say("[Greeting] temperature = " + tempC + " C, weather_code = " + code + ", is_day = " + (isDay ? 1 : 0));
        return { temp: tempC, code: code, isDay: isDay };
    }

    // ==== Apple WeatherKit (REST) support ===============================
    // WeatherKit wants a short-lived ES256 JWT: header {alg,kid,id,typ} and
    // payload {iss,sub,iat,exp}. With the .p8 key filled in Settings the token
    // is signed on the phone (pure BigInt math, no WebCrypto needed) right
    // before each run, so it never goes stale. A ready-made token in wkToken
    // is used first when present and still valid.
    // == WeatherKit crypto start ==
    var WK0 = null, WK1 = null, WK2 = null, WK3 = null, WK4 = null, WK8 = null;
    function wkInit() {
        if (WK0 === null) {
            WK0 = BigInt(0); WK1 = BigInt(1); WK2 = BigInt(2);
            WK3 = BigInt(3); WK4 = BigInt(4); WK8 = BigInt(8);
        }
    }

    function b64urlEncode(bytes) {
        var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
        var out = "";
        for (var i = 0; i < bytes.length; i += 3) {
            var b0 = bytes[i] & 255;
            var b1 = i + 1 < bytes.length ? (bytes[i + 1] & 255) : 0;
            var b2 = i + 2 < bytes.length ? (bytes[i + 2] & 255) : 0;
            out += chars.charAt(b0 >> 2);
            out += chars.charAt(((b0 & 3) << 4) | (b1 >> 4));
            if (i + 1 < bytes.length) out += chars.charAt(((b1 & 15) << 2) | (b2 >> 6));
            if (i + 2 < bytes.length) out += chars.charAt(b2 & 63);
        }
        return out;
    }

    function b64Decode(str) {
        var s = String(str || "").replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/=]/g, "");
        var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var out = [];
        var buf = 0, bits = 0;
        for (var i = 0; i < s.length; i++) {
            var ch = s.charAt(i);
            if (ch === "=") break;
            var v = chars.indexOf(ch);
            if (v < 0) continue;
            buf = (buf << 6) | v;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out.push((buf >> bits) & 255);
                if (bits > 0) buf = buf & ((1 << bits) - 1); else buf = 0;
            }
        }
        return out;
    }

    function utf8Bytes(s) {
        var str = String(s);
        var out = [];
        for (var i = 0; i < str.length; i++) {
            var c = str.charCodeAt(i);
            if (c < 0x80) out.push(c);
            else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
            else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
                var c2 = str.charCodeAt(++i);
                var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
                out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
            } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        }
        return out;
    }

    function sha256(bytes) {
        var K = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
            0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
            0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
            0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
        ];
        var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
        var l = bytes.length;
        var padLen = ((l + 1 + 8 + 63) >> 6) << 6;
        var msg = [];
        var i;
        for (i = 0; i < l; i++) msg.push(bytes[i] & 255);
        msg.push(0x80);
        while (msg.length < padLen - 8) msg.push(0);
        var bitLen = l * 8;
        var hi = Math.floor(bitLen / 4294967296);
        var lo = bitLen >>> 0;
        msg.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255,
                 (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
        var w = new Array(64);
        for (var off = 0; off < padLen; off += 64) {
            for (var t = 0; t < 16; t++) {
                w[t] = (((msg[off + t * 4] << 24) | (msg[off + t * 4 + 1] << 16) |
                         (msg[off + t * 4 + 2] << 8) | msg[off + t * 4 + 3]) >>> 0);
            }
            for (t = 16; t < 64; t++) {
                var g15 = w[t - 15], g2 = w[t - 2];
                var s0 = (((g15 >>> 7) | (g15 << 25)) ^ ((g15 >>> 18) | (g15 << 14)) ^ (g15 >>> 3)) >>> 0;
                var s1 = (((g2 >>> 17) | (g2 << 15)) ^ ((g2 >>> 19) | (g2 << 13)) ^ (g2 >>> 10)) >>> 0;
                w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
            }
            var a = H[0], b = H[1], c = H[2], dd = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
            for (t = 0; t < 64; t++) {
                var S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
                var ch = ((e & f) ^ ((~e) & g)) >>> 0;
                var temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
                var S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
                var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
                var temp2 = (S0 + maj) >>> 0;
                h = g; g = f; f = e; e = (dd + temp1) >>> 0;
                dd = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
            }
            H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + dd) >>> 0;
            H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
        }
        var out = [];
        for (i = 0; i < 8; i++) {
            out.push((H[i] >>> 24) & 255, (H[i] >>> 16) & 255, (H[i] >>> 8) & 255, H[i] & 255);
        }
        return out;
    }

    function hmacSha256(key, data) {
        var k = [];
        var i;
        if (key.length > 64) k = sha256(key);
        else for (i = 0; i < key.length; i++) k.push(key[i] & 255);
        var ipad = [], opad = [];
        for (i = 0; i < 64; i++) {
            var kb = i < k.length ? k[i] : 0;
            ipad.push(kb ^ 0x36);
            opad.push(kb ^ 0x5c);
        }
        return sha256(opad.concat(sha256(ipad.concat(data))));
    }

    function hexToBytes(hex) {
        var out = [];
        for (var i = 0; i + 1 < hex.length; i += 2) out.push(parseInt(hex.substr(i, 2), 16));
        return out;
    }

    // Accept a raw 64-hex scalar, the .p8 base64 body, or the whole PEM text.
    function extractPrivateKeyScalar(raw) {
        var s = String(raw || "").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
        if (/^[0-9a-fA-F]{64}$/.test(s)) return hexToBytes(s);
        var bytes = b64Decode(s);
        for (var i = 0; i + 37 <= bytes.length; i++) {
            if (bytes[i] === 0x02 && bytes[i + 1] === 0x01 && bytes[i + 2] === 0x01 &&
                bytes[i + 3] === 0x04 && bytes[i + 4] === 0x20) {
                return bytes.slice(i + 5, i + 37);
            }
        }
        return null;
    }

    function tokenExpiry(tok) {
        try {
            var parts = String(tok || "").split(".");
            if (parts.length !== 3) return 0;
            var b = b64Decode(parts[1]);
            var s = "";
            for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
            var obj = JSON.parse(s);
            return (obj && Number(obj.exp)) || 0;
        } catch (e) { return 0; }
    }

    function bytesToBigInt(b) {
        var hex = "";
        for (var i = 0; i < b.length; i++) {
            var h = (b[i] & 255).toString(16);
            hex += h.length < 2 ? "0" + h : h;
        }
        return hex === "" ? WK0 : BigInt("0x" + hex);
    }

    function bigIntToBytes(n, len) {
        var hex = n.toString(16);
        while (hex.length < len * 2) hex = "0" + hex;
        if (hex.length > len * 2) hex = hex.substring(hex.length - len * 2);
        return hexToBytes(hex);
    }

    function mod(a, m) { var r = a % m; return r < WK0 ? r + m : r; }

    function modInv(a, m) {
        var t = WK0, newT = WK1, r = m, newR = mod(a, m);
        while (newR != WK0) {
            var q = r / newR;
            var tmp = t - q * newT; t = newT; newT = tmp;
            tmp = r - q * newR; r = newR; newR = tmp;
        }
        if (r != WK1) throw new Error("modInv: not invertible");
        return mod(t, m);
    }

    // Jacobian point double for P-256 (curve parameter a = -3).
    function p256Double(P, p) {
        var X1 = P[0], Y1 = P[1], Z1 = P[2];
        if (Z1 == WK0 || Y1 == WK0) return [WK0, WK1, WK0];
        var Y1sq = Y1 * Y1 % p;
        var S = WK4 * X1 % p * Y1sq % p;
        var Z1sq = Z1 * Z1 % p;
        var M = WK3 * mod(X1 * X1 % p - Z1sq * Z1sq % p, p) % p;
        var X3 = mod(M * M % p - WK2 * S % p, p);
        var Y1_4 = Y1sq * Y1sq % p;
        var Y3 = mod(M * ((S - X3) % p) % p - WK8 * Y1_4 % p, p);
        var Z3 = WK2 * Y1 % p * Z1 % p;
        return [X3, Y3, Z3];
    }

    function p256Add(P, Q, p) {
        if (P[2] == WK0) return Q;
        if (Q[2] == WK0) return P;
        var X1 = P[0], Y1 = P[1], Z1 = P[2], X2 = Q[0], Y2 = Q[1], Z2 = Q[2];
        var Z1Z1 = Z1 * Z1 % p, Z2Z2 = Z2 * Z2 % p;
        var U1 = X1 * Z2Z2 % p, U2 = X2 * Z1Z1 % p;
        var S1 = Y1 * Z2 % p * Z2Z2 % p, S2 = Y2 * Z1 % p * Z1Z1 % p;
        if (U1 == U2) {
            if (S1 != S2) return [WK0, WK1, WK0];
            return p256Double(P, p);
        }
        var H = mod(U2 - U1, p);
        var R = mod(S2 - S1, p);
        var HH = H * H % p;
        var HHH = HH * H % p;
        var V = U1 * HH % p;
        var X3 = mod(R * R % p - HHH - WK2 * V % p, p);
        var Y3 = mod(R * ((V - X3) % p) % p - S1 * HHH % p, p);
        var Z3 = H * Z1 % p * Z2 % p;
        return [X3, Y3, Z3];
    }

    function p256BaseMult(k, p, Gx, Gy) {
        var G = [Gx, Gy, WK1];
        var R = [WK0, WK1, WK0];
        var bits = k.toString(2);
        for (var i = 0; i < bits.length; i++) {
            R = p256Double(R, p);
            if (bits.charAt(i) === "1") R = p256Add(R, G, p);
        }
        if (R[2] == WK0) return null;
        var zInv = modInv(R[2], p);
        var zInv2 = zInv * zInv % p;
        return [R[0] * zInv2 % p, R[1] * zInv2 % p * zInv % p];
    }

    // ES256 JWT with deterministic k (RFC 6979, HMAC-SHA256) and low-S.
    function mintWeatherKitJwt(team, keyId, serviceId, dBytes) {
        wkInit();
        var p = BigInt("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff");
        var n = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
        var Gx = BigInt("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296");
        var Gy = BigInt("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5");
        var d = bytesToBigInt(dBytes) % n;
        if (d == WK0) throw new Error("empty private key");
        var now = Math.floor(Date.now() / 1000);
        var header = { alg: "ES256", kid: keyId, id: team + "." + serviceId, typ: "JWT" };
        var payload = { iss: team, sub: serviceId, iat: now, exp: now + 3600 };
        var signingInput = b64urlEncode(utf8Bytes(JSON.stringify(header))) + "." +
                           b64urlEncode(utf8Bytes(JSON.stringify(payload)));
        var z = bytesToBigInt(sha256(utf8Bytes(signingInput))) % n;
        var xOct = bigIntToBytes(d, 32);
        var hOct = bigIntToBytes(z, 32);
        var V = [], K = [], i;
        for (i = 0; i < 32; i++) { V.push(1); K.push(0); }
        K = hmacSha256(K, V.concat([0]).concat(xOct).concat(hOct));
        V = hmacSha256(K, V);
        K = hmacSha256(K, V.concat([1]).concat(xOct).concat(hOct));
        V = hmacSha256(K, V);
        var k, r, s;
        for (;;) {
            V = hmacSha256(K, V);
            k = bytesToBigInt(V);
            if (k > WK0 && k < n) {
                var R = p256BaseMult(k, p, Gx, Gy);
                r = R[0] % n;
                if (r != WK0) {
                    s = modInv(k, n) * ((z + r * d) % n) % n;
                    if (s != WK0) break;
                }
            }
            K = hmacSha256(K, V.concat([0]));
            V = hmacSha256(K, V);
        }
        if (s > n / WK2) s = n - s;
        var sig = bigIntToBytes(r, 32).concat(bigIntToBytes(s, 32));
        return signingInput + "." + b64urlEncode(sig);
    }
    // == WeatherKit crypto end ==

    // Apple WeatherKit conditionCode -> same style of icon as the example.
    // The condition NSStrings / NSMutableArray are built once and reused on
    // every weather refresh (avoids ~70 RemoteCalls per refresh).
    var wkCodes = ["Clear", "MostlyClear", "PartlyCloudy", "MostlyCloudy", "Cloudy",
        "Foggy", "Haze", "Smoky", "BlowingDust", "Breezy", "Windy",
        "Drizzle", "FreezingDrizzle", "Rain", "HeavyRain", "FreezingRain", "SunShowers",
        "Flurries", "SunFlurries", "Snow", "HeavySnow", "BlowingSnow", "Blizzard",
        "Sleet", "WintryMix", "Hail",
        "IsolatedThunderstorms", "ScatteredThunderstorms", "Thunderstorms", "StrongStorms",
        "TropicalStorm", "Hurricane", "Hot", "Frigid"];
    var wkCodeArray = 0;
    var wkCodeStrings = [];
    function weatherKitIcon(codeStr, isDay) {
        var idx = -1;
        if (isPtr(codeStr)) {
            if (!isPtr(wkCodeArray)) {
                var arr = msg(msg(cls("NSMutableArray"), "alloc"), "init");
                if (isPtr(arr)) {
                    for (var i = 0; i < wkCodes.length; i++) {
                        var s = ns(wkCodes[i]);
                        wkCodeStrings.push(s);
                        msg(arr, "addObject:", s);
                    }
                    wkCodeArray = arr;
                }
            }
            if (isPtr(wkCodeArray)) idx = intVal(msg(wkCodeArray, "indexOfObject:", codeStr));
        }
        switch (idx) {
            case 0:  return isDay ? "\u2600\uFE0F" : "\uD83C\uDF19";          // Clear
            case 1:  return isDay ? "\uD83C\uDF24\uFE0F" : "\uD83C\uDF19";    // MostlyClear
            case 2:  return isDay ? "\u26C5" : "\u2601\uFE0F";                // PartlyCloudy
            case 3:  return isDay ? "\uD83C\uDF25\uFE0F" : "\u2601\uFE0F";    // MostlyCloudy
            case 4:  return "\u2601\uFE0F";                                    // Cloudy
            case 5: case 6: case 7: case 8: return "\uD83C\uDF2B\uFE0F";       // Fog/Haze/Smoky/Dust
            case 9: case 10: return "\uD83C\uDF2C\uFE0F";                      // Breezy/Windy
            case 11: case 12: case 16: return "\uD83C\uDF26\uFE0F";            // Drizzle/SunShowers
            case 13: case 14: case 15: return "\uD83C\uDF27\uFE0F";            // Rain/Heavy/Freezing
            case 17: case 18: case 23: case 24: case 25: return "\uD83C\uDF28\uFE0F"; // Flurries/Sleet/Hail
            case 19: case 20: case 21: case 22: return "\u2744\uFE0F";         // Snow/Blizzard
            case 26: case 27: case 28: case 29: return "\u26C8\uFE0F";         // Thunderstorms
            case 30: case 31: return "\uD83C\uDF00";                           // TropicalStorm/Hurricane
            case 32: return "\u2600\uFE0F";                                    // Hot
            case 33: return "\u2744\uFE0F";                                    // Frigid
            default: return "\u2601\uFE0F";
        }
    }

    function getWeatherKitToken() {
        var now = Math.floor(Date.now() / 1000);
        var canMint = !!(cfgWkKey && cfgWkTeam && cfgWkKeyID && cfgWkService);
        if (cfgWkToken) {
            var exp = tokenExpiry(cfgWkToken);
            if (exp > now + 30) {
                say("[Greeting] Apple Weather: using wkToken (exp=" + exp + ")");
                return cfgWkToken;
            }
            say("[Greeting] Apple Weather: wkToken expired/unreadable" + (canMint ? " \u2014 minting from key" : ""));
        }
        if (!canMint) {
            var missing = [];
            if (!cfgWkKey) missing.push("wkKey");
            if (!cfgWkTeam) missing.push("wkTeam");
            if (!cfgWkKeyID) missing.push("wkKeyID");
            if (!cfgWkService) missing.push("wkService");
            say("[Greeting] Apple Weather: not configured (missing " + missing.join(", ") + ") \u2014 using Open-Meteo");
            return "";
        }
        try {
            var dBytes = extractPrivateKeyScalar(cfgWkKey);
            if (!dBytes) { say("[Greeting] Apple Weather: wkKey is not a readable .p8 key"); return ""; }
            var token = mintWeatherKitJwt(cfgWkTeam, cfgWkKeyID, cfgWkService, dBytes);
            say("[Greeting] Apple Weather: minted fresh token on device (exp=" + tokenExpiry(token) + ")");
            return token;
        } catch (e) {
            say("[Greeting] Apple Weather: token mint failed: " + e);
            return "";
        }
    }

    function fetchWeatherKit(place, token) {
        var parts = place.split(",");
        var lat = Number(trim(parts[0]));
        var lon = Number(trim(parts[1]));
        if (!isFinite(lat) || !isFinite(lon)) {
            say("[Greeting] Apple Weather: bad weatherPlace: " + place);
            return null;
        }
        var urlStr = "https://weatherkit.apple.com/api/v1/weather/en/" + lat + "/" + lon + "?dataSets=currentWeather";
        var url = msg(cls("NSURL"), "URLWithString:", ns(urlStr));
        if (!isPtr(url)) { say("[Greeting] Apple Weather: URL failed"); return null; }
        // 5 s timeout keeps a stalled WeatherKit call inside QuickLoader's 15 s
        // budget, leaving room for the Open-Meteo fallback + placing the label.
        var req = msg(msg(cls("NSMutableURLRequest"), "alloc"), "initWithURL:cachePolicy:timeoutInterval:",
                      url, 1, doubleBits(5));
        if (!isPtr(req)) { say("[Greeting] Apple Weather: request alloc failed"); return null; }
        msg(req, "setHTTPMethod:", ns("GET"));
        msg(req, "setValue:forHTTPHeaderField:", ns("Bearer " + token), ns("Authorization"));
        var data = msg(cls("NSURLConnection"), "sendSynchronousRequest:returningResponse:error:", req, 0, 0);
        if (!isPtr(data)) { say("[Greeting] Apple Weather: no response (network?)"); return null; }
        var root = msg(cls("NSJSONSerialization"), "JSONObjectWithData:options:error:", data, 0, 0, 0);
        if (!isPtr(root)) { say("[Greeting] Apple Weather: response was not JSON (HTTP 401/403?)"); return null; }
        var cur = msg(root, "objectForKey:", ns("currentWeather"));
        if (!isPtr(cur)) {
            // Apple error bodies look like {"reason":"Invalid token"}; report the
            // common ones by comparing strings (no NSString->JS string bridge).
            var reason = msg(root, "objectForKey:", ns("reason"));
            var known = ["Invalid token", "Invalid Key ID", "Invalid Service ID", "Expired token",
                         "Missing Authentication", "Unauthorized", "Forbidden", "Bad Request"];
            var why = "unknown reason";
            if (isPtr(reason)) {
                for (var k = 0; k < known.length; k++) {
                    if (intVal(msg(reason, "isEqualToString:", ns(known[k]))) !== 0) { why = known[k]; break; }
                }
            }
            say("[Greeting] Apple Weather: API error (" + why + ") \u2014 check Team ID, Key ID, Service ID and that WeatherKit is enabled on the key + Service ID");
            return null;
        }
        var tnum = msg(cur, "objectForKey:", ns("temperature"));
        if (!isPtr(tnum)) { say("[Greeting] Apple Weather: no temperature in response"); return null; }
        var tempC = roundNumber(tnum);
        var codeStr = msg(cur, "objectForKey:", ns("conditionCode"));
        var dayNum = msg(cur, "objectForKey:", ns("daylight"));
        var isDay = isPtr(dayNum) ? (intVal(msg(dayNum, "intValue")) !== 0) : true;
        var icon = weatherKitIcon(codeStr, isDay);
        say("[Greeting] Apple Weather: " + tempC + " C, icon=" + icon + ", daylight=" + (isDay ? 1 : 0));
        return { temp: tempC, icon: icon };
    }

    // Final format: "<icon> <temp>° Good Night, Vico"
    // No comma between temperature and greeting; only the comma before the name.
    var weatherPrefix = "";
    var weatherSource = "none";
    var weatherData = null; // { icon, temp, source }
    var syncLastOkMs = 0;

    // --- Top Off Jeep Weather sync snapshot (full sync) ---------------------
    function jsonStr(dict, key, max) {
        var o = msg(dict, "objectForKey:", ns(key));
        if (!isPtr(o)) return "";
        var sCls = cls("NSString");
        if (isPtr(sCls) && intVal(msg(o, "isKindOfClass:", sCls)) === 0) return "";
        var len = intVal(msg(o, "length"));
        if (!(len > 0)) return "";
        var n = Math.min(len, max || 80);
        var out = "";
        for (var i = 0; i < n; i++) {
            out += String.fromCharCode(intVal(msg(o, "characterAtIndex:", i)) & 0xffff);
        }
        return out;
    }
    function jsonNum(dict, key, dflt) {
        var o = msg(dict, "objectForKey:", ns(key));
        if (!isPtr(o)) return dflt;
        var nCls = cls("NSNumber");
        if (isPtr(nCls) && intVal(msg(o, "isKindOfClass:", nCls)) === 0) return dflt;
        return intVal(msg(o, "intValue"));
    }
    function jsonBool(dict, key, dflt) {
        var o = msg(dict, "objectForKey:", ns(key));
        if (!isPtr(o)) return dflt;
        var nCls = cls("NSNumber");
        if (isPtr(nCls) && intVal(msg(o, "isKindOfClass:", nCls)) === 0) return dflt;
        return intVal(msg(o, "boolValue")) !== 0;
    }
    // Same style of icon as the WeatherKit path, keyed by Top Off's actual
    // condition (WeatherKit rawValue, falling back to the display text).
    function topOffIcon(conditionId, conditionText, isDay) {
        var key = String(conditionId || "").toLowerCase().replace(/[^a-z]/g, "");
        var text = String(conditionText || "").toLowerCase();
        if (!key) {
            if (text.indexOf("thunder") !== -1 || text.indexOf("storm") !== -1) key = "thunderstorms";
            else if (text.indexOf("blizzard") !== -1 || text.indexOf("flurr") !== -1 || text.indexOf("snow") !== -1) key = "snow";
            else if (text.indexOf("sleet") !== -1 || text.indexOf("wintry") !== -1 || text.indexOf("hail") !== -1) key = "sleet";
            else if (text.indexOf("freezing rain") !== -1) key = "freezingrain";
            else if (text.indexOf("drizzle") !== -1) key = "drizzle";
            else if (text.indexOf("rain") !== -1 || text.indexOf("shower") !== -1) key = "rain";
            else if (text.indexOf("fog") !== -1 || text.indexOf("haze") !== -1 || text.indexOf("smoke") !== -1) key = "foggy";
            else if (text.indexOf("wind") !== -1 || text.indexOf("breez") !== -1) key = "windy";
            else if (text.indexOf("partly") !== -1) key = "partlycloudy";
            else if (text.indexOf("mostly cloudy") !== -1) key = "mostlycloudy";
            else if (text.indexOf("cloud") !== -1 || text.indexOf("overcast") !== -1) key = "cloudy";
            else if (text.indexOf("mostly sunny") !== -1 || text.indexOf("mostly clear") !== -1) key = "mostlyclear";
            else if (text.indexOf("sunny") !== -1 || text.indexOf("clear") !== -1) key = "clear";
        }
        switch (key) {
            case "clear": return isDay ? "\u2600\uFE0F" : "\uD83C\uDF19";
            case "mostlyclear": return isDay ? "\uD83C\uDF24\uFE0F" : "\uD83C\uDF19";
            case "partlycloudy": return isDay ? "\u26C5" : "\u2601\uFE0F";
            case "mostlycloudy": return isDay ? "\uD83C\uDF25\uFE0F" : "\u2601\uFE0F";
            case "cloudy": case "overcast": return "\u2601\uFE0F";
            case "foggy": case "haze": case "smoky": case "blowingdust": return "\uD83C\uDF2B\uFE0F";
            case "breezy": case "windy": return "\uD83C\uDF2C\uFE0F";
            case "drizzle": case "freezingdrizzle": case "sunshowers": return "\uD83C\uDF26\uFE0F";
            case "rain": case "heavyrain": case "freezingrain": return "\uD83C\uDF27\uFE0F";
            case "flurries": case "sunflurries": case "sleet": case "wintrymix": case "hail": return "\uD83C\uDF28\uFE0F";
            case "snow": case "heavysnow": case "blowingsnow": case "blizzard": return "\u2744\uFE0F";
            case "isolatedthunderstorms": case "scatteredthunderstorms": case "thunderstorms": case "strongstorms": return "\u26C8\uFE0F";
            case "tropicalstorm": case "hurricane": return "\uD83C\uDF00";
            case "hot": return "\u2600\uFE0F";
            case "frigid": return "\u2744\uFE0F";
            default: return "\u2601\uFE0F";
        }
    }
    function fetchTopOffSync() {
        var url = msg(cls("NSURL"), "URLWithString:", ns(cfgSyncURL));
        if (!isPtr(url)) return null;
        var req = msg(msg(cls("NSMutableURLRequest"), "alloc"), "initWithURL:cachePolicy:timeoutInterval:",
                      url, 1, doubleBits(5));
        if (!isPtr(req)) return null;
        msg(req, "setHTTPMethod:", ns("GET"));
        if (cfgSyncKey) msg(req, "setValue:forHTTPHeaderField:", ns("Bearer " + cfgSyncKey), ns("Authorization"));
        var data = msg(cls("NSURLConnection"), "sendSynchronousRequest:returningResponse:error:", req, 0, 0);
        if (!isPtr(data)) return null;
        var root = msg(cls("NSJSONSerialization"), "JSONObjectWithData:options:error:", data, 0, 0, 0);
        if (!isPtr(root)) return null;
        if (!jsonBool(root, "valid", false)) return null;
        var tempC = jsonNum(root, "temperatureC", 999);
        if (tempC < -100 || tempC > 100) return null;
        var validUntil = jsonNum(root, "validUntil", 0);
        if (validUntil > 0 && validUntil + 120 < Math.floor(Date.now() / 1000)) return null;
        var condId = jsonStr(root, "conditionId", 48);
        var cond = jsonStr(root, "condition", 60);
        var h = new Date().getHours();
        var isDay = jsonBool(root, "daylight", h >= 6 && h < 19);
        var isForecast = jsonBool(root, "isForecast", false);
        var lastKnown = jsonBool(root, "lastKnown", false);
        return {
            temp: tempC,
            icon: topOffIcon(condId, cond, isDay),
            forecast: isForecast,
            lastKnown: lastKnown
        };
    }
    function trySyncWeather() {
        if (!cfgShowTemp || !cfgSyncURL) return false;
        var s = fetchTopOffSync();
        if (s === null) return false;
        syncLastOkMs = Date.now();
        var changed = weatherSource !== "topoff-sync" || weatherData === null ||
                      weatherData.icon !== s.icon || weatherData.temp !== s.temp;
        weatherData = { icon: s.icon, temp: s.temp, source: "topoff-sync" };
        weatherPrefix = weatherData.icon + " " + weatherData.temp + "\u00B0 ";
        weatherSource = "topoff-sync";
        if (changed) {
            say("[Greeting] Top Off sync: " + weatherPrefix + "(weather=topoff-sync" +
                (s.lastKnown ? ", last-known" : "") + (s.forecast ? ", forecast" : "") + ")");
        }
        return { changed: changed };
    }

    function refreshWeather() {
        if (!cfgShowTemp) return false;
        if (trySyncWeather()) return true;
        if (cfgSyncURL) say("[Greeting] Top Off sync unavailable \u2014 using WeatherKit directly");
        var wkWeather = null;
        var wkTokenValue = getWeatherKitToken();
        if (wkTokenValue) wkWeather = fetchWeatherKit(cfgPlace, wkTokenValue);
        if (wkWeather !== null) {
            weatherData = { icon: wkWeather.icon, temp: wkWeather.temp, source: "apple-weatherkit" };
        } else {
            var w = fetchWeather(cfgPlace);
            if (w !== null) {
                weatherData = { icon: weatherEmoji(w.code, w.isDay), temp: w.temp, source: "open-meteo-fallback" };
            }
        }
        if (weatherData === null) return false; // keep any previous weather instead
        weatherPrefix = weatherData.icon + " " + weatherData.temp + "\u00B0 ";
        weatherSource = weatherData.source;
        return true;
    }

    refreshWeather();

    function buildText() {
        var g = greetingForHour(new Date().getHours());
        if (cfgName) g = g + ", " + cfgName;
        return weatherPrefix + g;
    }
    var latestText = buildText();
    say("[Greeting] text: " + latestText + " (weather=" + weatherSource + ")");

    function parseHex(hex) {
        var h = String(hex || "").replace("#", "");
        if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
        if (!/^[0-9a-fA-F]{6}$/.test(h)) h = "FFFFFF";
        return [
            parseInt(h.substring(0, 2), 16) / 255,
            parseInt(h.substring(2, 4), 16) / 255,
            parseInt(h.substring(4, 6), 16) / 255
        ];
    }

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

    // --- Find Home Screen windows (no new UIWindow!) ------------------------
    // A foldable can have more than one Home Screen window (cover display,
    // inner display portrait/landscape). Attach one label to every Home Screen
    // window that exists right now. In the live build a timer keeps the
    // greeting/weather fresh; idle ticks make zero SpringBoard calls.
    function currentRootView() {
        var ctrl = msgM(cls("SBIconController"), "sharedInstance");
        var mgr = msgM(ctrl, "iconManager");
        var rootCtl = msgM(mgr, "rootFolderController");
        var rv = 0;
        if (isPtr(rootCtl)) {
            if (responds(rootCtl, "rootFolderView")) rv = msgM(rootCtl, "rootFolderView");
            if (!isPtr(rv) && responds(rootCtl, "rootFolderViewIfLoaded")) {
                rv = msgM(rootCtl, "rootFolderViewIfLoaded");
            }
        }
        return rv;
    }

    // Classify windows with a single isKindOfClass: call each (SBHomeScreenWindow
    // and its subclasses), which keeps the number of RemoteCalls small even
    // when SpringBoard has dozens of windows (the Duo reported 50).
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
            // Fallback for unusual builds where the class lookup failed.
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
        var rootView = 0, host = 0;
        if (logDetails) {
            rootView = currentRootView();
            host = isPtr(rootView) ? msgM(rootView, "window") : 0;
        }
        var app = msgM(cls("UIApplication"), "sharedApplication");
        if (logDetails && !isPtr(host)) host = msgM(app, "keyWindow");
        if (logDetails && !isPtr(host)) {
            var wins0 = msgM(app, "windows");
            if (isPtr(wins0)) host = msgM(wins0, "firstObject");
        }
        var winArr = msgM(app, "windows");
        var cnt = isPtr(winArr) ? intVal(msgM(winArr, "count")) : 0;
        if (logDetails) {
            say("[Greeting] rootView=" + (isPtr(rootView) ? "ok" : "nil"));
            say("[Greeting] host window=" + (isPtr(host) ? "ok" : "nil"));
            say("[Greeting] windows=" + cnt);
        }
        var list = [];
        for (var wi = 0; wi < cnt; wi++) {
            var w = msgM(winArr, "objectAtIndex:", wi);
            if (!isPtr(w)) continue;
            var info = homeInfoForWindow(w);
            if (!info.home) continue;
            if (logDetails) {
                // Only Home Screen windows are described (keeps RemoteCalls low).
                var clsName = info.cls || classDescOf(w);
                var wDesc = clsName.indexOf("StatusBar") !== -1 ? "" : " desc=" + objcStr(msgM(w, "description"), 90);
                say("[Greeting] home window[" + wi + "] class=" + clsName +
                    " sameAsRootWindow=" + (String(w) === String(host) ? 1 : 0) +
                    (info.rvcCls ? " rootVC=" + info.rvcCls : "") + wDesc);
            }
            list.push(w);
        }
        if (logDetails) {
            if (!list.length && isPtr(host)) list.push(host);
            say("[Greeting] home windows=" + list.length);
        }
        return { view: rootView, windows: list, total: cnt, host: host };
    }

    var winInfo = listHomeWindows(true);
    var rootView = winInfo.view;
    var homeWindows = winInfo.windows;
    if (!homeWindows.length) { say("[Greeting] ERROR: no Home Screen window"); return; }

    // Remove a leftover label from a previous version that used rootView.
    if (isPtr(rootView)) {
        var oldRootLabel = msgM(rootView, "viewWithTag:", TAG);
        if (isPtr(oldRootLabel)) {
            msgM(oldRootLabel, "removeFromSuperview");
            say("[Greeting] removed old label");
        }
    }

    // Apple's current system font (SF Pro), sized by the Font Size slider.
    // systemFontOfSize: takes a CGFloat; doubleBits() sends it as its 8-byte
    // IEEE-754 bit pattern through the 64-bit bridge.
    var fontSrc = "system";
    function makeFont() {
        var f = msgM(cls("UIFont"), "systemFontOfSize:", doubleBits(cfgFontSize));
        if (isPtr(f)) { fontSrc = "system"; return f; }
        f = msgM(cls("UIFont"), "preferredFontForTextStyle:", ns("UICTFontTextStyleTitle1"));
        fontSrc = isPtr(f) ? "fallback-title1" : "none";
        return f;
    }
    function makeColor() {
        var rgb = parseHex(cfgColor);
        var ci = msgM(cls("CIColor"), "colorWithString:", ns(rgb[0] + " " + rgb[1] + " " + rgb[2] + " 1.0"));
        var color = isPtr(ci) ? msgM(cls("UIColor"), "colorWithCIColor:", ci) : 0;
        if (!isPtr(color)) color = msgM(cls("UIColor"), "whiteColor");
        return color;
    }

    // --- Build labels on the main thread ------------------------------------
    var lastAttachWarnMs = 0;
    function removeOld(container) {
        if (!isPtr(container)) return false;
        var removed = false;
        // Also remove the WKWebView greeting variants (tags 0x47445757 / 0x47445756) on Re-run.
        var wvTags = [0x47445757, 0x47445756];
        for (var ti = 0; ti < wvTags.length; ti++) {
            var oldWv = msgM(container, "viewWithTag:", wvTags[ti]);
            if (isPtr(oldWv)) {
                msgM(oldWv, "removeFromSuperview");
                say("[Greeting] removed old WebView greeting");
                removed = true;
            }
        }
        var old = msgM(container, "viewWithTag:", TAG);
        if (isPtr(old)) {
            msgM(old, "removeFromSuperview");
            removed = true;
        }
        return removed;
    }

    function placeGreeting(container, quiet) {
        removeOld(container);
        var label = msgM(msgM(cls("UILabel"), "alloc"), "init");
        if (!isPtr(label)) {
            if (!quiet || Date.now() - lastAttachWarnMs > 300000) {
                lastAttachWarnMs = Date.now();
                say("[Greeting] " + (quiet ? "WARN" : "ERROR") + ": UILabel init failed" +
                    (quiet ? " (will retry)" : ""));
            }
            return false;
        }
        msgM(label, "setText:", ns(latestText));
        var font = makeFont();
        if (isPtr(font)) msgM(label, "setFont:", font);
        msgM(label, "setTextColor:", makeColor());
        msgM(label, "setUserInteractionEnabled:", 0);
        msgM(label, "setOpaque:", 0);
        msgM(label, "setBackgroundColor:", msgM(cls("UIColor"), "clearColor"));
        msgM(label, "setTag:", TAG);
        msgM(label, "sizeToFit");
        msgM(container, "addSubview:", label);
        msgM(container, "bringSubviewToFront:", label);
        // Move the label with its layer transform. KVC handles the CGFloat
        // values (the JS bridge cannot pass doubles or structs to
        // setFrame:/setCenter:). No CAAnimation is used.
        var layer = msgM(label, "layer");
        if (isPtr(layer)) {
            msgM(layer, "setValue:forKeyPath:", num(cfgPosX), ns("transform.translation.x"));
            msgM(layer, "setValue:forKeyPath:", num(cfgPosY), ns("transform.translation.y"));
        } else {
            say("[Greeting] WARN: no label layer");
        }
        msgM(label, "setNeedsDisplay");
        return isPtr(msgM(label, "superview"));
    }

    // Initial paint: rebuild fresh labels so changed settings apply on Re-run.
    var placed = 0;
    var knownHomeKeys = {};
    for (var hi = 0; hi < homeWindows.length; hi++) {
        if (placeGreeting(homeWindows[hi], false)) {
            placed++;
            knownHomeKeys[String(homeWindows[hi])] = true;
        }
    }
    var appliedText = placed > 0 ? latestText : "";
    say("[Greeting] " + (placed > 0 ? "SUCCESS" : "WARN: not attached") +
        ": \"" + latestText + "\" at x=" + cfgPosX + " y=" + cfgPosY +
        " font=" + fontSrc + " " + cfgFontSize + "pt weather=" + weatherSource +
        " windows=" + placed + "/" + homeWindows.length);

    // Re-enumerate Home Screen windows and make sure each has a current label.
    // textUpdate=true refreshes existing labels; new windows are always labeled;
    // routine scans skip already-known windows (zero calls on them). Windows are
    // always re-enumerated so a window destroyed by fold/rotation is never used.
    function syncWindows(textUpdate, quiet) {
        var info = listHomeWindows(false);
        var wins = info.windows;
        var placedCount = 0;
        var attachedNew = 0;
        var nextKnown = {};
        if (!wins.length) {
            if (Date.now() - lastAttachWarnMs > 300000) {
                lastAttachWarnMs = Date.now();
                say("[Greeting] WARN: no Home Screen windows returned (calls refused/unavailable?) — will retry");
            }
            return { placed: 0, attachedNew: 0, homeCount: 0, failed: true };
        }
        for (var wi = 0; wi < wins.length; wi++) {
            var w = wins[wi];
            var key = String(w);
            var fresh = !knownHomeKeys[key];
            if (!textUpdate && !fresh) {
                placedCount++;
                nextKnown[key] = true;
                continue;
            }
            var label = msgM(w, "viewWithTag:", TAG);
            if (!isPtr(label)) {
                if (placeGreeting(w, quiet)) {
                    placedCount++;
                    attachedNew++;
                    nextKnown[key] = true;
                }
            } else {
                if (textUpdate) {
                    msgM(label, "setText:", ns(latestText));
                    msgM(label, "sizeToFit");
                    msgM(w, "bringSubviewToFront:", label);
                    msgM(label, "setNeedsDisplay");
                }
                placedCount++;
                nextKnown[key] = true;
            }
        }
        knownHomeKeys = nextKnown;
        return { placed: placedCount, attachedNew: attachedNew, homeCount: wins.length, failed: placedCount === 0 };
    }

    // --- Live auto-update (experimental background-live build) --------------
    // QuickLoader/RepoTweaks keep timers alive after the script returns. Idle
    // ticks are pure JS (zero SpringBoard calls); work only happens on a text
    // change, a due weather refresh, or a rare window scan. If calls fail (e.g.
    // Cyanide lost its SpringBoard session), it fails safe: keeps the old
    // labels/text, pauses with growing backoff and retries later.
})();
