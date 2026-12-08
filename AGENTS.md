# Agent Rules — Wattcycle ESP32 Gateway (monorepo)

This file is the contract for humans and coding agents working in this repository.

## Mission

Maintain a **monorepo** (Phase 2 cutover in progress):

1. **`hub_m5_wattcycle`** (COM23) — M5Stack Basic web hub (:6789) + multi-peer ESP-NOW RX (BMS + solar) + auth/OTA.
2. **`bridge_ttgo_wattcycle`** (COM19) — Wattcycle / XDZN BMS over BLE → ESP-NOW TX (TTGO; no web / auth / OTA).
3. **`bridge_wattcycle_tdongle`** (COM7) — same BMS bridge on **Pocket-Dongle-S3-0.96** (ST7735 + 1 button; NimBLE 2.x).
4. **`bridge_xt369p`** (COM22) — ATorch XT369P over Classic SPP → ESP-NOW TX (TTGO only; S3 has no Classic BT).
5. **`bridge_ecoflow_delta3`** (COM8, Pocket-Dongle-S3-0.96) — EcoFlow DELTA 3 BLE → ESP-NOW TX (read-only UI; `*_headless` for bare DevKit).
6. **`hub_ttgo_wattcycle`** (legacy) — Phase 1 combined hub; keep until M5 cutover is verified (tag V1.0.0 rollback).

Shared wire protocols and utils live in `src/common/` (`Xt369pEspNowProtocol`, `WattcycleEspNowProtocol`).

## Non-negotiable rules

### Security

- **Never** hardcode Wi-Fi credentials, OTA passwords, web passwords, BMS secrets, or ESP-NOW PMK in source.
- Inject secrets only via environment variables consumed by PlatformIO:
  - M5 hub: `WIFI_SSID`, `WIFI_PASS`, `ESPNOW_BMS_BRIDGE_MAC`, `ESPNOW_BRIDGE_MAC` (XT), `ESPNOW_ECOFLOW_BRIDGE_MAC`, `ESPNOW_PMK`
  - BMS bridge: `WIFI_SSID` (channel), `BMS_BLE_ADDRESS`, `ESPNOW_PEER_MAC`, `ESPNOW_PMK`
  - XT bridge: `WIFI_SSID` (channel), `XT369P_BT_ADDRESS`, `ESPNOW_PEER_MAC`, `ESPNOW_PMK`
  - EcoFlow bridge: `WIFI_SSID` (channel), `ECOFLOW_BLE_ADDRESS`, `ECOFLOW_SERIAL`, `ECOFLOW_USER_ID`, `ESPNOW_PEER_MAC`, `ESPNOW_PMK`
  - Legacy TTGO hub: also `BMS_BLE_ADDRESS` + single `ESPNOW_BRIDGE_MAC`
- Web UI auth (hub only): salted SHA-256 in NVS (`wg_auth`); RAM sessions (max 4; oldest-expiring eviction); telemetry APIs gated server-side.
- Auth ISP: `IAuthSessionService` (web) + `IAuthPhysicalConfirm` (buttons/display); physical confirm/reset private on `AuthService`.
- HTTP on LAN is intentional on the hub (classic ESP32 + NimBLE). Do not expose port 6789 publicly.
- Do not commit `.env` files, private keys, or telemetry dumps with PII.

### Architecture (SOLID + DI)

- Prefer **interfaces** (`I*`) at domain boundaries.
- Construct concrete adapters only in each target’s `main.cpp`; composition roots depend on interfaces.
- Shared Cursor skills/rules: deploy from sibling `CursorCodingSkills` (`.\deploy.ps1 -ProjectPath` this repo). Guardrail engine: `tools/esp_cpp_guardrails` (wrapped by `scripts/check_guardrails.ps1`).
- Dual-core defaults: radio / BLE / ESP-NOW tasks on **PRO_CPU (0)**; heavier UI / app work on **APP_CPU (1)**.
- Layout:
  - `src/common/` — `Util/`, `EspNow/` protocols + `IEspNowCommandSender`, shared `Bms/` models
  - `src/hub_common/` — shared hub Auth, HttpApi (web), Ota, Telemetry store/codec, Esp health
  - `src/hub_m5_wattcycle/` — M5 display, Wifi, multi-peer EspNow RX, composition root
  - `src/boards/` — shared board HAL (`IButtonSource`, TTGO / T-Dongle pin maps)
  - `src/bridge_ttgo_wattcycle/` — Bms BLE, EspNow TX, TTGO or T-Dongle display — **no** Auth/HttpApi/Ota
  - `src/bridge_xt369p/` — Meter/SPP, EspNow TX, Display — **no** Auth/HttpApi/Ota
  - `src/bridge_ecoflow_delta3/` — EcoFlow BLE (read-only), EspNow TX, T-Dongle UI (or Null headless) — **no** Auth/HttpApi/Ota
  - `src/hub_ttgo_wattcycle/` — legacy Phase 1 hub (target-specific BLE poller / display)
  - `web/` SPA → `scripts/bundle_web.ps1` → LittleFS `data/` (hub only)
- Browser chart history is localStorage-only (Phase 1).
- No nested classes; **≤ 400 lines per file**, **≤ 30 methods per class**.
- Run `scripts/check_guardrails.ps1` (also via `scripts/run_tests.ps1`).
- No `UNIT_TEST` / test ifdefs in headers **or** `.cpp`. Prefer portable types (`std::mutex`) or unconditional device includes in device-only TUs; exclude device adapters from `native` `build_src_filter` instead of ifdef stubs.

### Quality gates after meaningful changes

1. `.\scripts\run_tests.ps1`
2. Thermo-nuclear code-quality review (blocking findings must be fixed before merge).
3. Update `README.md` when behavior, scripts, hardware assumptions, or architecture change.

### Platform / hardware assumptions

- Classic **ESP32** (`ESP32-D0WDQ6`) for TTGO hubs/bridges; **ESP32-S3** for Pocket-Dongle BMS + EcoFlow (BLE only — no Classic SPP).
- Default ports: M5 hub **COM23**, BMS TTGO **COM19**, BMS Pocket-Dongle **COM7**, XT **COM22**, EcoFlow Pocket-Dongle **COM8**.
- TTGO display: ST7789V pins MOSI=19, SCLK=18, CS=5, DC=16, RST=23, BL=4.
- Dongle HAL: `src/boards/dongle_s3/` — `PinsPocketClone096.h` (Pocket-Dongle-S3-0.96 clone, default BMS/EcoFlow) vs `PinsLilygoOfficial.h` (official LilyGO T-Dongle-S3 + APA102); pick with `BOARD_DONGLE_POCKET` / `BOARD_DONGLE_LILYGO` via `ActiveBoardPins.h`.
- Pocket clone display: ST7735 80×160 pins MOSI=11, SCLK=10, CS=12, DC=13, RST=14; backlight hard-wired (no GPIO); button GPIO0. Skill: `esp-pocket-dongle-s3-096-display`.
- Official LilyGO T-Dongle-S3: ST7735 pins MOSI=3, SCLK=5, CS=4, DC=2, RST=1, BL=38 (active LOW), APA102 DI=40/CI=39; smoke env `bridge_tdongle_lilygo_tft_smoke` (default COM28 USB CDC).
- Protocol refs: [qume/wattcycle_ble](https://github.com/qume/wattcycle_ble); `docs/XT369P_PROTOCOL.md`.

### Documentation style

- README is **English**.
- Prefer Mermaid diagrams and short Quick Start command blocks.
- Public methods on `I*.h` interfaces and `bridge_ecoflow_delta3` headers need a one-line `///` intent comment (enforced by `scripts/check_guardrails.ps1`).

### Coding style

- Clear, pronounceable names.
- Headers declare intent; `.cpp` files stay boring and direct.
- Prefer small pure parsers unit-tested on `native`.
- Hardware adapters stay behind interfaces.

## Useful commands

```powershell
$env:WIFI_SSID = "your-ssid"
$env:WIFI_PASS = "your-password"
$env:BMS_BLE_ADDRESS = "AA:BB:CC:DD:EE:FF"

.\scripts\run_tests.ps1
.\scripts\flash.ps1 -Target HubTtgoWattcycle -Port COM19
.\scripts\flash.ps1 -Target BridgeWattcycleTdongle -Port COM7
.\scripts\flash.ps1 -Target BridgeXt369p -Port COM22
.\scripts\flash.ps1 -Target BridgeEcoflowDelta3 -Port COM8
.\scripts\flash.ps1 -Target Both -HubPort COM19 -BridgePort COM22
.\scripts\pair_espnow_link.ps1 -HubPort COM19 -BridgePort COM22 -Flash
.\scripts\flash_ota.ps1 -Hostname wattcycle-gateway
```

## Out of scope (unless explicitly requested)

- Writing charge/discharge control commands to the BMS.
- Storing long-term history on the TTGO hub (Phase 2 M5 + SD).
- Migrating hub to M5 / ESP32-P4 without following the Phase 2 HAL plan.
- Shipping in-process HTTPS on classic ESP32 + NimBLE until a lighter TLS path exists.

## Learned User Preferences

- P4 panel bottom menu order: Bureau (Overview) first, Home second, Camera third, then domain pages (Plugs/Smoke/…), Account last; keep Link outside the scrolling menu.
- Bureau overview: EF Delta 3 (AC/DC/USB ports); EF Stream belongs on Home only, never on Bureau. Home: Smart Meter + plugs + EF Stream Modbus battery W (+chg/−disch) + Other.
- P4 AC5000 Modbus: User env `ECOFLOW_AC5000_HOST` (optional `ECOFLOW_AC5000_PORT`/`UNIT`); read-only 40519–40527; never write heartbeat 40608. Enable Local API/Modbus on STREAM in EcoFlow app if TCP :502 refuses.
- Web hub menu: Reports sits just before Account; guest can enable a Reports tab bit (`kTabReports`) independently of History.
- Shelly smoke authorize/config UX should mirror plugs but stay a separate smoke-detector domain stack — do not fold smoke into plugs.
- After meaningful P4/web work, run thermo-nuclear code-quality review and prefer atomic commits (commit only when explicitly asked).
- Prefer `dd/mm/yyyy` dates in P4 web UI and keep UTF-8 so symbols like `°` render cleanly (no mojibake separators).
- Guest sessions must not expose MAC/IP/port or other network-identifying details.
- Guest Account tab bits are append-only in `IGuestAccess` / `WattcycleGuestTabs` (Home + Smart Meter + AC5000/EF Stream after Reports); live SM grid requires Home or Smart Meter bit, never Overview alone.
- Reports Smart Meter submenu after Solar: HP/HC import bars, cumul, and day detail; plugs−SM delta as HC residual / HP surplus; SM export as gratis opportunity cost (not bill credit); Stream inject already lowers SM import — do not double-count inject credit on the SM view.
- Solar Reports: per-day production bars plus period cumul curve; Ah charts use dual Y-axis / niceCeil scaling.
- Home Stream↔Grid edge uses batt−AC (not UPS Modbus as SM); costing ledger is SM-centric (import bill, Stream pass-through vs self, inject credit).

## Learned Workspace Facts

- ESP32-P4 panel hub lives under `hub_p4_wattcycle`; default flash path is `.\scripts\flash_p4_panel.ps1 -Port COM25`.
- Shelly Plug M Gen3 and Shelly Plus Smoke share UDP **2267** NotifyStatus demux on P4; plugs whitelist `/plugs.cfg`, smoke whitelist `/smoke.cfg`; smoke device ids use the `shellyplussmoke-` prefix.
- Authorized smoke detectors use a ~48 h online stale window because the hardware sleeps between reports; web Smoke tab + overview strip, panel Smoke page + overview LED card (click → Smoke page).
- P4 web includes energy reports plus gzip-compressed history download with browser-side cache (today’s report stays refreshable).
- EcoFlow Smart Meter Dual CT (ES81) bridge: LilyGO `bridge_ecoflow_smartmeter` (COM28), bk622 fields 515/616 → grid W, ESP-NOW magic `EFSM`; hub peer env `ESPNOW_SMARTMETER_BRIDGE_MAC` / `P4_SMARTMETER_MAC`.
- Solar daily Wh/Ah use soft day-delta vs prior EOD baseline (not a hard XT369P midnight reset); lifetime totals stay on the meter counters.
