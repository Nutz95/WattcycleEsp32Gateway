# Wattcycle ESP32 Gateway

> Monorepo: **M5Stack web hub** (Wi‑Fi + ESP-NOW RX) + **bridges**
> (Wattcycle BLE / XT369P SPP / EcoFlow DELTA 3 BLE → ESP-NOW) — one dashboard on the LAN.

[![PlatformIO](https://img.shields.io/badge/PlatformIO-ESP32-orange)](https://platformio.org/)
[![Protocol](https://img.shields.io/badge/BLE-Wattcycle%20%2F%20XDZN-blue)](https://github.com/qume/wattcycle_ble)
[![Web](https://img.shields.io/badge/Web%20UI-port%206789-green)](#quick-start)

---

## Why this exists

Wattcycle packs expose rich BMS data over **Bluetooth**, but they do **not** ship a
routable web server. Phones work locally; remote / LAN dashboards do not. The same
gap applies to the XT369P wattmeter and EcoFlow station apps — this hub aggregates
them on the LAN.

One hub + three bridges, one repo:

```mermaid
flowchart TB
  subgraph bridges [Bridges]
    BMS["Wattcycle BMS BLE"] --> BridgeBms["bridge_ttgo_wattcycle COM19"]
    XT["XT369P SPP"] --> BridgeXt["bridge_xt369p COM22"]
    EF["EcoFlow DELTA 3 BLE"] --> BridgeEf["bridge_ecoflow_delta3 COM8"]
  end
  subgraph hub [Hub M5Stack Basic COM23]
    EspNowRx["ESP-NOW RX multi-peer"]
    Store["Telemetry store + SD history"]
    Web["HTTP SPA + auth :6789"]
    Ntp["NTP clock"]
  end
  BridgeBms -->|"ESP-NOW"| EspNowRx
  BridgeXt -->|"ESP-NOW"| EspNowRx
  BridgeEf -->|"ESP-NOW"| EspNowRx
  EspNowRx --> Store --> Web
  Store --> SD[(SD card)]
  Ntp --> Store
  Web --> Browser["Browser"]
```

Prefer `.\scripts\pair_espnow_link.ps1` for first-time MAC + PMK setup, then
`.\scripts\flash.ps1 -Target All` (includes EcoFlow S3 when `EcoflowBridgePort` is set).

The SPA (`data/`) is flashed into hub **LittleFS**. Optional **SD** on the M5 holds
daily CSV history (`/history/YYYY/MM/YYYY-MM-DD.csv`, UTC dates; older flat files stay readable; v2 adds pack Ah/MOS/PCB and solar Wh/Ah; v3 EcoFlow ports; v4 Smart Meter Dual CT grid W / Wh).

---

## Hardware

Classic hubs/bridges use **ESP32-D0WDQ6**, 4 MB flash, Silicon Labs CP210x USB-UART.  
BLE bridges also run on **Pocket-Dongle-S3-0.96** (ESP32-S3, ST7735 80×160, one button; BL hard-wired).  
Dongle UI: shared `DonglePanelShell` + DRAM/PSRAM double-buffer + `AppCoreDisplayUiTask` on **APP_CPU (1)**; BLE/ESP-NOW on **PRO_CPU (0)**.  
Pocket/LilyGO ST7735 envs live in `platformio.dongle.ini` (included via `extra_configs`).  
XT369P stays on TTGO — Classic SPP is unavailable on ESP32-S3.

| Role | Board | Port | Notes |
|------|-------|------|-------|
| Web hub | **M5Stack Basic** | **COM23** | Wi-Fi SPA :6789, multi-peer ESP-NOW RX, optional SD, NTP |
| BMS bridge | LILYGO TTGO T-Display | **COM19** | Wattcycle BLE → ESP-NOW TX (no web) |
| BMS bridge (alt) | Pocket-Dongle-S3-0.96 | **COM7** | Same BMS path; NimBLE 2.x + compact UI |
| Solar bridge | LILYGO TTGO T-Display | **COM22** | XT369P Classic SPP → ESP-NOW TX (no web) |
| EcoFlow bridge | Pocket-Dongle-S3-0.96 | **COM8** | DELTA 3 BLE → ESP-NOW TX (SoC, ports, SOH, cell/MOS temps; no web / OTA) |

### TTGO bridge display (ST7789V 1.14″)

<p align="center">
  <img src="Resources/ESP_TTGO.jpg" alt="LILYGO TTGO T-Display ESP32" width="720" />
</p>

<p align="center">
  <img src="Resources/Esp32-TTGO_Pinout.png" alt="LILYGO TTGO T-Display ESP32 pinout" width="720" />
</p>

| Signal | GPIO |
|--------|------|
| MOSI | 19 |
| SCLK | 18 |
| CS | 5 |
| DC | 16 |
| RST | 23 |
| Backlight | 4 |

---

## Protocols

| Device | Doc |
|--------|-----|
| Wattcycle / XDZN BMS (BLE) | [docs/WATTCYCLE_PROTOCOL.md](docs/WATTCYCLE_PROTOCOL.md) · upstream [qume/wattcycle_ble](https://github.com/qume/wattcycle_ble) |
| ATorch XT369P (Classic SPP) | [docs/XT369P_PROTOCOL.md](docs/XT369P_PROTOCOL.md) |
| EcoFlow DELTA 3 (BLE, read-only) | [GATT/auth protocol](docs/ECOFLOW_BLE_PROTOCOL.md) |

### Wattcycle BLE (short)

| Step | Detail |
|------|--------|
| Discover | Names starting with `XDZN` or `WT` |
| Service | `0xFFF0` |
| Notify / Write / Auth | `FFF1` / `FFF2` / `FFFA` |
| Auth | Write ASCII `HiLink` to `FFFA` (no pairing) |
| Framing | Head `0x7E` (or `0x1E`) … Modbus CRC16 … tail `0x0D` |
| Main DP | Analog Quantity **140** (`0x8C`) — SoC, V, I, cells, temps… |

### XT369P solar meter

<p align="center">
  <img src="Resources/xt369p.png" alt="ATorch XT369P wattmeter" width="420" />
</p>

<p align="center">
  <img src="Resources/xt369p_front_back.png" alt="XT369P front and back" width="560" />
</p>

Classic SPP name `XT369P_SPP` → TTGO `bridge_xt369p` → ESP-NOW → hub. Frame layout and checksum notes are in the protocol doc above.
On link loss the bridge recycles Classic BT once per reconnect tick: soft `end`/`begin` first, then a full controller deinit after **3 consecutive connect failures** (sticky ACL). Classic TX is raised after begin (`ESP_PWR_LVL_P9`). After ~3 h continuously offline — including never-linked since boot — the bridge requests an MCU reboot (`SPP_STALE_REBOOT_MS`). Wi‑Fi ESP-NOW TX stays modest for thin USB hubs.

---

## Repository layout (monorepo)

```text
src/
  common/                 # Util + ESP-NOW protocols (+ shared Bms models)
  hub_common/             # Auth, HttpApi, Ota, Telemetry store, hub IStatusDisplay
  hub_m5_wattcycle/       # M5 web hub (COM23): ESP-NOW RX, SD, M5GFX pages
  hub_p4_wattcycle/       # P4 pages, overview flow, LVGL painter (ESP-NOW comes last)
  boards/                 # Shared board HAL (TTGO / T-Dongle pins + buttons)
  bridge_ttgo_wattcycle/  # BMS BLE → ESP-NOW TX (COM19 TTGO / COM7 T-Dongle)
  bridge_xt369p/          # XT369P SPP → ESP-NOW TX (COM22)
  bridge_ecoflow_delta3/  # EcoFlow DELTA 3 BLE → ESP-NOW TX (COM8 T-Dongle)
  hub_ttgo_wattcycle/     # Optional combined TTGO hub (rollback / single-board)
web/                      # SPA (hub LittleFS only)
docs/                     # protocol notes + EcoFlow bridge plan
scripts/                  # flash.ps1 / pair_espnow_link / run_tests / …
test/                     # native Unity tests (hub parsers)
```

| PlatformIO env | Port | Role |
|----------------|------|------|
| `hub_m5_wattcycle` | COM23 | Web hub + multi-peer ESP-NOW RX + SD/NTP |
| `bridge_ttgo_wattcycle` | COM19 | BMS BLE → ESP-NOW TX (TTGO) |
| `bridge_wattcycle_tdongle` | COM7 | BMS BLE → ESP-NOW TX (T-Dongle-S3) |
| `bridge_xt369p` | COM22 | SPP → ESP-NOW TX (no web) |
| `bridge_ecoflow_delta3` | COM8 | EcoFlow DELTA 3 BLE → ESP-NOW TX (T-Dongle UI) |
| `bridge_ecoflow_delta3_headless` | COM8 | EcoFlow without TFT (bare S3 DevKit) |
| `hub_ttgo_wattcycle` | COM19 | Optional combined TTGO hub (BLE + web on one board) |
| `native` | — | Host unit tests |

Design goals: **SOLID**, constructor injection, files **&lt; 400 lines**, classes **&lt; 30 methods**, **no nested classes**.

---

## Quick Start

### 0. Prerequisites

- [PlatformIO Core](https://platformio.org/install/cli) (`pio` on PATH)
- PowerShell 5+ / 7+
- M5 hub on USB (**COM23**); BMS TTGO **COM19** or Pocket-Dongle **COM7**; XT bridge **COM22**; EcoFlow S3 **COM8**

Install toolchains and libraries once (Arduino-ESP32 cores are large; `flash.ps1` otherwise downloads them on first use and can look stuck):

```powershell
.\scripts\setup_pio.ps1
```

Dongle builds use the installed `espressif32` platform and `tool-esptoolpy` 4.9. The ST7735 SPI fix is in-tree — do not pin `espressif32@6.5.0` (that forces the 2.0.14 core, ~230 MB, and is no longer required).
- Environment variables (**required**, never commit secrets):

```powershell
$env:WIFI_SSID = "YourWifiName"
$env:WIFI_PASS = "YourWifiPassword"          # hub STA join (bridges use SSID for channel only)
$env:BMS_BLE_ADDRESS = "AA:BB:CC:DD:EE:FF"   # on BMS bridge — BLE MAC only
# Optional solar bridge:
# $env:XT369P_BT_ADDRESS = "AA:BB:CC:DD:EE:FF"
# ESPNOW_* set by pair_espnow_link.ps1 (hub peers + shared PMK)
```

> **BMS connection:** only the BLE MAC (`BMS_BLE_ADDRESS` on the BMS bridge) is required. Auth uses the fixed Wattcycle `HiLink` key over GATT (no pairing, no serial number). Find the MAC in the phone app or any BLE scanner (`XDZN…` / `WT…` names).

### 1. Run unit tests + guardrails

```powershell
.\scripts\run_tests.ps1
```

### 2. Flash firmwares (USB)

```powershell
# M5 hub only (firmware + LittleFS)
.\scripts\flash.ps1 -Target HubM5 -Port COM23

# Individual bridges
.\scripts\flash.ps1 -Target BridgeTtgoWattcycle -Port COM19
.\scripts\flash.ps1 -Target BridgeWattcycleTdongle -Port COM7
.\scripts\flash.ps1 -Target BridgeXt369p -Port COM22
.\scripts\flash.ps1 -Target BridgeEcoflowDelta3 -Port COM8

# Hub + BMS + XT + EcoFlow (distinct COM ports)
.\scripts\flash.ps1 -Target All -HubPort COM23 -BmsBridgePort COM19 -XtBridgePort COM22 -EcoflowBridgePort COM8
```

The JC 4.3″ panel is a separate Arduino-ESP32 P4 sketch. The ST7701 and GT911
drivers live in `third_party/jc4880_panel`. Pass the panel COM port.

```powershell
.\scripts\flash_p4_panel.ps1 -CompileOnly
.\scripts\flash_p4_panel.ps1 -Port COM25
```

Optional STREAM AC 5000 Modbus (P4 LAN poll, read-only — no heartbeat write):

```powershell
[Environment]::SetEnvironmentVariable("ECOFLOW_AC5000_HOST", "192.168.xxx.xxx", "User")
# optional: ECOFLOW_AC5000_PORT=502, ECOFLOW_AC5000_UNIT=1
```

This panel's ROM is `esp32p4-eco2` (before v3). The script builds that variant. A v3 bootloader resets in a loop and the panel stays black.

The same flash writes the dashboard onto the panel. Open the IP shown on the Esp page, port **6789**. The P4 serves the site; the C6 is only the Wi-Fi radio. First account setup asks for a tap on the panel. Day history is written to a FAT32 card in the TF slot (`/history/YYYY/MM/YYYY-MM-DD.csv`, UTC). Older flat files stay readable. Leave the card as FAT32. The status-bar Wi-Fi and Bluetooth icons open the link page. The SD icon opens the Esp page and turns yellow under 25% free, red under 10% free, and red with a mark when the card is missing. The backlight and the panel scan turn off after one minute without a touch or the side boot button, and come back on the next touch or that button. The Camera tab keeps the panel dark while a browser holds the picture, and drops the picture and microphone when that tab closes. The front OV02C10 feeds RGB565 through the ISP, then the hub encodes JPEG for the browser. The ES8311 is opened for the microphone only, with the speaker amp kept off. The radios and the history writer keep running.

Shelly Plug M Gen3 metering (P4 only): point each plug’s **RPC over UDP** at the hub IP, port **2267**. On the web **Plugs** tab, turn on listen, then **Authorize** by device id (`shellyplugmg3-…`) and set a display name (saved in `/plugs.cfg`). Bubble cards show live watts, Wh today, and a History link. The History tab has a **Plugs** sub-tab (power / Wh-today curves, filter by plug). The panel **Plugs** page shows authorized names and watts. Day energy is the delta of the plug’s lifetime `wh_total` (logged under `/history/plugs/YYYY-MM-DD.csv`); the hub does not reset the Shelly counter.

Shelly Plus Smoke (P4 only, same UDP **2267**): on the web **Smoke** tab, listen then **Authorize** by id (`shellyplussmoke-…`; saved in `/smoke.cfg`). Cards show alarm / mute / battery. The Overview strip lists authorized detectors (tap to open Smoke). The panel **Smoke** page shows status and battery; detectors can sleep for long stretches and stay “online” for up to 48 h after the last packet.

History day downloads (`/api/history/day`, `/api/history/plugs/day`) default to **gzip** (`Content-Type: application/gzip`, verified round-trip on device; falls back to plain CSV in the **same** response if compress/verify fails). Use `?encoding=identity` to force streamed plain CSV. The browser caches valid gzip bodies in **IndexedDB** and decompresses with `DecompressionStream` (no silent second identity fetch). The signed-in **Reports** tab rolls up pack/solar/EcoFlow and plugs energy (day/week/month/year), estimates cost from multi-profile tariffs (Manuel / Tarif Bleu Base·HC-HP·Tempo), and includes a **Comparatif** subtab (plugs energy + prorated monthly fee vs the active profile). The P4 hub fetches Tempo colors and official Tarif Bleu rates (`/api/tempo`, `/api/tariff-catalog`, `/api/tempo-calendar`); Overview shows today/tomorrow chips; Tariffs can sync the catalog for the subscribed kVA and open a Tempo calendar of color dots (history + predictions, with prior-season counts when available). Estimates are indicative — not a full EDF invoice.

### 2b. Pair ESP-NOW peers

Plug the hub and bridges (including EcoFlow S3), then run the pairing script
(writes `ESPNOW_*` User env vars and can flash):

```powershell
.\scripts\pair_espnow_link.ps1 `
  -HubPort COM23 `
  -BmsBridgePort COM19 `
  -XtBridgePort COM22 `
  -EcoflowBridgePort COM8 `
  -Flash
```

```text
BRIDGES (COM19 / COM22 / COM8)  --ESP-NOW-->  HUB M5 (COM23)

ESPNOW_PEER_MAC               on each BRIDGE = HUB STA MAC
ESPNOW_BMS_BRIDGE_MAC         on HUB         = BMS bridge STA MAC
ESPNOW_BRIDGE_MAC             on HUB         = XT bridge STA MAC
ESPNOW_ECOFLOW_BRIDGE_MAC     on HUB         = EcoFlow S3 bridge STA MAC
ESPNOW_PMK                    on ALL         = same secret
```

### 3. Open the dashboard

1. Read the IP on the hub screen (M5, or the P4 Esp page).
2. Browse to:

```text
http://<esp-ip>:6789/
```

Binary telemetry API (decoded in the browser; **requires login session cookie**):

```text
http://<esp-ip>:6789/api/telemetry.bin
```

### Web authentication

- First visit with empty NVS: browser asks for username/password → the hub asks for a **physical confirm** (M5: **Btn B = OK**, **Btn A / C = Cancel**; P4: tap the confirm bar).
- Username ≤32 `[A-Za-z0-9._-]`; password 8–64 printable ASCII. Auth JSON bodies capped at 512 bytes (overflow / injection hardening). Three failed logins lock further attempts for 10 minutes.
- After credentials are stored (salted SHA-256 in NVS `wg_auth`), the SPA stays on the login screen until `/api/auth/login` succeeds. Telemetry is rejected with **401** without a valid `wg_session` cookie (`HttpOnly; SameSite=Strict`).
- Guest access is off by default, and a new config grants no tabs. On the P4, a signed-in Account page or the Gateway page can turn it on; the flag and the tab mask are `/guest.cfg` on the SD card. Guests receive telemetry and history only for the ticked tabs (including optional **Reports**, **Home**, and **Smart Meter**). Home gets a brief Smart Meter grid snapshot; Smart Meter unlocks the full SM tab and day-history columns (Reports can also unlock SM energy columns for costing). A history file keeps every column on the card; a guest download replaces columns for unticked equipment with zeros. Addresses, the IP, ports, the Wattcycle serial, and the manufacturer name are left out. The camera, plugs/smoke admin, meter commands, the guest switch, hub tariff refresh, and the microphone level stay signed-in. The HTTP server only serves `.html`, `.js`, and `.css`, so `/guest.cfg` and `/history` are not static downloads. Account always offers Sign in. The P4 Account page can reset the login: confirm on the panel, create the new login in the browser, then confirm on the panel again.
- Forgot password / Account tab: follow the on-device reset prompt, then recreate credentials. Use **Account** to sign out.
- Threat model: HTTP on LAN + local password. Sessions are RAM-only (re-login after reboot). Do **not** expose port 6789 to the public internet.
- **HTTPS note:** on this classic ESP32 + NimBLE stack, in-process TLS freezes the device under load — HTTP is intentional until a lighter TLS path exists.

Web sources live in `web/` (HTML views + CSS + JS modules). `scripts/bundle_web.ps1` packs them into `data/` before LittleFS upload (ETag caching on static assets). The `data/` folder is gitignored — regenerate with the bundle script / PlatformIO pre-script. On the P4 hub, the first boot copies that image onto the SD card and then unmounts LittleFS. The card stays mounted while the camera runs. The web picture is a 640×360 frame from the chip JPEG encoder at quality 95; the sensor itself stays at 1288×728. The microphone is read on core 0 and sent as 16 kHz mono IMA ADPCM. Its playback level is a slider on the Camera tab and on the panel Camera page (100 matches the previous fixed gain, the default is 80). EcoFlow samples are appended to the same SD day file as the pack and the meter while that link is up.

M5 face buttons: **A** = previous page, **B** = confirm / center, **C** = next page (labeled in the on-screen footer tiles). Backlight sleeps after idle input; the display UI task suspends while asleep and resumes on the next button press (wake only, no page change).

### Web UI screenshots

Each image matches one dashboard tab (**same order as the SPA nav**).

<table>
  <tr>
    <td align="center" width="50%">
      <p><strong>Overview</strong></p>
      <img src="Resources/Overview.jpg" alt="Overview tab — system power-flow diagram" width="100%" />
    </td>
    <td align="center" width="50%">
      <p><strong>Dashboard</strong></p>
      <img src="Resources/Dashboard.jpg" alt="Dashboard tab — EcoFlow, Wattcycle pack, and solar summary" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <p><strong>Solar</strong></p>
      <img src="Resources/Solar.jpg" alt="Solar tab — XT369P wattmeter live metrics and charts" width="100%" />
    </td>
    <td align="center" width="50%">
      <p><strong>EcoFlow</strong></p>
      <img src="Resources/Ecoflow.jpg" alt="EcoFlow tab — DELTA 3 station telemetry" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <p><strong>History</strong></p>
      <img src="Resources/History.jpg" alt="History tab — pack / solar / EcoFlow charts" width="100%" />
    </td>
    <td align="center" width="50%">
      <p><strong>Cells</strong></p>
      <img src="Resources/Cells.jpg" alt="Cells tab — per-cell voltages" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <p><strong>Temps</strong></p>
      <img src="Resources/Temps.jpg" alt="Temps tab — MOS / PCB / cell temperatures" width="100%" />
    </td>
    <td align="center" width="50%">
      <p><strong>Alerts</strong></p>
      <img src="Resources/Alerts.jpg" alt="Alerts tab — BMS warning flags" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <p><strong>Gateway</strong></p>
      <img src="Resources/Gateway.jpg" alt="Gateway tab — Wi-Fi / ESP-NOW / bridge status" width="100%" />
    </td>
    <td align="center" width="50%">
      <p><strong>ESP</strong></p>
      <img src="Resources/Esp.jpg" alt="ESP tab — hub and bridge CPU, heap, chip temperature" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <p><strong>Account</strong></p>
      <img src="Resources/Account.jpg" alt="Account tab — logout and credential reset help" width="40%" />
    </td>
  </tr>
</table>

### 4. Later updates over the air

```powershell
.\scripts\flash_ota.ps1 -Hostname wattcycle-gateway
# or, if mDNS is flaky on Windows:
.\scripts\flash_ota.ps1 -Ip 192.168.x.y
```

### Manual PlatformIO commands

```powershell
pio test -e native
pio run -e hub_m5_wattcycle
pio run -e bridge_ttgo_wattcycle
pio run -e bridge_wattcycle_tdongle
pio run -e bridge_xt369p
pio run -e bridge_ecoflow_delta3
pio run -e hub_m5_wattcycle -t upload --upload-port COM23
pio run -e hub_m5_wattcycle -t uploadfs --upload-port COM23
pio run -e bridge_ttgo_wattcycle -t upload --upload-port COM19
pio run -e bridge_wattcycle_tdongle -t upload --upload-port COM7
pio run -e bridge_xt369p -t upload --upload-port COM22
pio run -e bridge_ecoflow_delta3 -t upload --upload-port COM8
pio device monitor -p COM23 -b 115200
```

---

## Configuration reference

| Variable / flag | Purpose | Target |
|-----------------|---------|--------|
| `WIFI_SSID` / `WIFI_PASS` | Hub STA credentials | M5 hub |
| `WIFI_SSID` | Bridge channel discovery (no join) | bridges |
| `BMS_BLE_ADDRESS` | Wattcycle BLE MAC | BMS bridge |
| `XT369P_BT_ADDRESS` | Optional Classic BT MAC (else name `XT369P_SPP`) | XT bridge |
| `ECOFLOW_BLE_ADDRESS` | EcoFlow station BLE MAC | EcoFlow bridge |
| `ECOFLOW_SERIAL` | Device serial (label) for V3 auth | EcoFlow bridge |
| `ECOFLOW_USER_ID` | EcoFlow account id (`ef_uid` / userinfo) | EcoFlow bridge |
| `ESPNOW_BMS_BRIDGE_MAC` | BMS bridge STA MAC (RX peer) | M5 hub |
| `ESPNOW_BRIDGE_MAC` | XT bridge STA MAC (RX peer) | M5 hub |
| `ESPNOW_ECOFLOW_BRIDGE_MAC` | EcoFlow S3 bridge STA MAC (RX peer) | M5 hub |
| `ESPNOW_PEER_MAC` | Hub STA MAC (TX peer) | bridges |
| `ESPNOW_PMK` | Shared 32-char hex secret | hub + bridges |
| `WEB_SERVER_PORT` | Default **6789** | M5 hub |
| `BMS_POLL_INTERVAL_MS` | Default **2000** | BMS bridge |
| `OTA_HOSTNAME` | Default `wattcycle-gateway` | M5 hub |
| `POSIX_TIMEZONE` | Local clock on M5 (default Europe/Paris) | M5 hub |

**EcoFlow login key (not an env var):** committed public app table at
`third_party/ecoflow/login_key.bin` (see that folder’s README). PlatformIO embeds
it via `scripts/embed_ecoflow_login_key.py`. Runtime auth still uses
`ECOFLOW_BLE_ADDRESS` / `ECOFLOW_SERIAL` / `ECOFLOW_USER_ID`.

---

## Architecture notes

```mermaid
classDiagram
  class IBmsBleClient
  class ITelemetryStore
  class IWifiConnector
  class IOtaUpdater
  class IWebGateway
  class IStatusDisplay
  class IAuthSessionService
  class IAuthPhysicalConfirm
  class GatewayApplication
  class TelemetryPoller

  GatewayApplication --> IWifiConnector
  GatewayApplication --> IOtaUpdater
  GatewayApplication --> IWebGateway
  GatewayApplication --> IStatusDisplay
  GatewayApplication --> IAuthPhysicalConfirm
  GatewayApplication --> TelemetryPoller
  TelemetryPoller --> IBmsBleClient
  TelemetryPoller --> ITelemetryStore
  IWebGateway --> ITelemetryStore
  IWebGateway --> IAuthSessionService
  IStatusDisplay ..> AuthPrompt : renders
```

Each target’s `main.cpp` constructs concrete adapters and injects them into that target’s `GatewayApplication` (interfaces only); auth `begin()` runs in `main` before the composition root.
Auth is ISP-split: `EspWebGateway` depends on `IAuthSessionService` (login/setup start only — physical confirm/reset stay private on `AuthService`); display/buttons use `IAuthPhysicalConfirm` + shared `auth::AuthPrompt`.
Browser chart history is **localStorage** (up to 24 h): live samples append continuously, and the History tab can **merge today’s SD CSV** (UTC day files under `/history/`) into that store so charts are complete after login. Picking another day in the list loads that CSV into the charts (gzip + IndexedDB day cache). CSV **v1** days only have pack/solar V·I·P; **v2** adds pack Ah/MOS/PCB and solar Wh/Ah; **v3** EcoFlow SoC/ports; **v4** Smart Meter Dual CT (`sm_ok,sm_grid_w,sm_energy_wh`). The **Bureau** tab is the office Delta 3 flow; **Home** is the house diagram (Smart Meter grid + plugs + AC5000 battery W via Modbus + Other residual). The **Smart Meter** tab charts today’s grid power/energy; History has a Smart Meter sub-tab for the selected SD day (gzip + IndexedDB). The dedicated **Wattcycle** tab shows pack live metrics + charts (no cell grid). **Reports** (signed-in) aggregates cached days and optional tariff costing.
M5 overview clock uses local time via `POSIX_TIMEZONE` (default Europe/Paris `CET-1CEST,M3.5.0,M10.5.0/3`); SD filenames stay UTC.
`scripts/check_guardrails.ps1` wraps shared `tools/esp_cpp_guardrails` (from sibling [CursorCodingSkills](../CursorCodingSkills); deploy with `.\deploy.ps1 -ProjectPath` this repo). It fails if files grow past limits, nested classes appear, a header under the opted-in trees defines more than one type, `UNIT_TEST` leaks into headers, or concrete adapter headers leak outside `main.cpp` / their domain. The P4 hub is one of those trees.

---

## Credits & references

- Protocol: [qume/wattcycle_ble](https://github.com/qume/wattcycle_ble)
- Related ecosystem: ioBroker.wattcycle, dbus-serialbattery XDZN BLE driver discussions
- Display: LILYGO TTGO T-Display / ST7789V community pinouts

---

## License

See [LICENSE](LICENSE).
