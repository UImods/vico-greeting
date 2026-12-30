# FINAL SETUP — Vico Dock + Greeting (user-confirmed, Dec 30 2026)

## 1) Recent Dock (Vico Dock) — FINAL 1.2.0, all screens, orientation-aware divider, app-close fix, no alert

- Source repo.json (paste into Cyanide -> Sources; brand-new gist, delete the old 1.1.0 source first):
  https://gist.githubusercontent.com/UImods/5c5a3f3fbf85c0350c9bcf8a1c8a033a/raw/repo.json
- Tweak: Vico Dock -> **Recent Dock** version **1.2.0**
- Script URL:
  https://gist.githubusercontent.com/UImods/5c5a3f3fbf85c0350c9bcf8a1c8a033a/raw/recent_dock.js
- Size / SHA-256: 12,655 bytes / 4A0D6AC7D13E65648D7A39A127E2238658F566A7FF7F0F2A8E3A3C2F535E29B3
- GitHub mirror (raw):
  https://raw.githubusercontent.com/UImods/vico-greeting/main/recent_dock_final.js
  Repo JSON mirror:
  https://raw.githubusercontent.com/UImods/vico-greeting/main/recent_dock_final_repo.json
  Gist repo.json copy: recent_dock_final_gist_repo.json
- Local copy: C:\Users\alber\AppData\Local\Temp\opencode\greeting\recent_dock_final.js
- What it does:
  - 2 most recent apps in the Duo dock, newest replaces oldest, live updates (recentsController delegate = suggestions model)
  - vertical recents layout on side docks (recents list iconLocation copied from user dock list)
  - short divider auto-adapts via Auto Layout multipliers: horizontal in vertical side docks (outer + inner landscape), vertical in horizontal bottom dock (inner portrait); width/height = 2/3 of divider's long side, min 1pt
  - native dock size (no platter transform): 1.1.0 scaled the platter with a 0.84 UIView transform, which made SpringBoard's app-close animation park the app snapshot outside the dock before snapping in. 1.2.0 removes that transform and resets it to identity if run before a respring, so app closes land on the dock icon.
  - applies to every connected UIWindowScene's floating dock controller
  - in-memory only: run once after respring/reboot; no alerts (log only)
  - Note: Home Layout Extras dock settings do NOT affect the floating dock; keep Home Layout Extras off if you don't need it in Queue
  - 1.1.0 backup kept in repo: recent_dock_final_v1.1.0_backup.js (compact 0.84 transform version, superseded)

## 2) Greeting (Top Off Jeep Weather home-screen greeting) — FINAL v6 (user-confirmed working, inner + outer)

- User-confirmed attached file (identical to repo greeting_webview.js):
- Size: 39,171 bytes
- SHA-256: 658B63F0332F8B56CB376B5EEFF49D53B9A31C965DCD6116D4AA5C44D1BDB9FB
- GitHub raw:
  https://raw.githubusercontent.com/UImods/vico-greeting/main/greeting_webview.js
- jsDelivr:
  https://cdn.jsdelivr.net/gh/UImods/vico-greeting@main/greeting_webview.js
- Backup copy in repo:
  https://raw.githubusercontent.com/UImods/vico-greeting/main/greeting_webview_final_backup.js
- User attachment backup:
  C:\Users\alber\AppData\Local\Temp\opencode\uploads\7dcf2e72-8f42-4e2f-9d88-69500a8a3100\greeting_webview (5).js
- Repo clone copy: %TEMP%\vico-greeting-repo\greeting_webview.js and greeting_webview_final_backup.js
- Run once via Cyanide QuickLoader after respring. Auto-updating (page polls Top Off /v1/snapshot each 60s) while SpringBoard stays up; no re-run needed during normal use.
- Restore old label: greeting_restore_label.js; cleanup: greeting_cleanup.js (both in repo).

## 3) Cyanide build in use

- Crashfix-patched Cylinder 1.1.0 build (Cyanide 2.0.9 beta 7 base), file-offset patch 0x57def8/0x57def9 01 01 -> 00 00.
- IPA mirror: https://cdn.jsdelivr.net/gh/UImods/vico-greeting@main/Cyanide-2.0.9-cylinder-1.1.0-crashfix.ipa
  (8,890,244 bytes; SHA-256 008EB96813B7764B54675F8C8E5A0A414D37051873AB6EAF274B5F462309398A)
- QuickLoader/Repo tweaks are in-memory only; after respring run Recent Dock once and greeting via QuickLoader once.
- Queue only auto-lists built-in Cyanide toggles (e.g. Home Layout Extras, Cylinder); Sources repo tweaks and QuickLoader local scripts do not auto-queue as separate items without rebuilding Cyanide.

## 4) Respring routine

1. Open Cyanide; confirm queued built-ins you actually use (e.g., Cylinder; turn off Home Layout Extras if unused).
2. Sources -> Vico Dock -> run Recent Dock (no alert).
3. QuickLoader -> run greeting_webview.js (no re-run needed until next respring/reboot).
