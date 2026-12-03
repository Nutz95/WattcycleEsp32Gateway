#include "P4PanelApp.h"

#include <Arduino.h>
#include <SD_MMC.h>

#include <cstring>

#include "Auth/AuthService.h"
#include "Auth/NvsCredentialStore.h"
#include "Display/P4DetailPages.h"
#include "Display/P4HomeFlowBuilder.h"
#include "Display/P4OverviewView.h"
#include "Esp/EspHealthSampler.h"
#include "HttpApi/EspWebGateway.h"
#include "Ac5000/NullEcoflowAc5000Client.h"
#include "EcoflowAc5000ModbusClient.h"
#include "P4Ac5000Poll.h"
#include "P4AuthTap.h"
#include "P4BuildSecrets.h"
#include "Display/P4LiveBoard.h"
#include "P4MeterCommands.h"
#include "P4SdHistory.h"
#include "P4StaRadio.h"
#include "P4WebPublish.h"
#include "Storage/HistorySampleFill.h"
#include "Telemetry/InMemoryTelemetryStore.h"
#include "Time/NtpClock.h"
#include "esp_heap_caps.h"
#include "driver/i2c_master.h"
#include <WiFi.h>
#include "P4CameraPage.h"
#include "P4GuestAccess.h"
#include "P4LiveView.h"
#include "P4MicLevel.h"
#include "P4ScreenSleep.h"
#include "Display/P4ShellyBoardSync.h"
#include "Display/P4TempoBoardSync.h"
#include "P4ShellyConfigStore.h"
#include "P4ShellyHistory.h"
#include "P4ShellySmokeConfigStore.h"
#include "P4ShellyUdp.h"
#include "P4SolarDayStore.h"
#include "EspHttpJsonClient.h"
#include "TariffHubService.h"
#include "Shelly/ShellyPlugHub.h"
#include "Shelly/ShellySmokeHub.h"
#include "Solar/SolarDayTracker.h"
#include "lvgl.h"
#include "pins_config.h"
#include "src/lcd/st7701_lcd.h"
#include "src/touch/gt911_touch.h"

namespace wattcycle::panel {
namespace {

bsp_lcd_handles_t lcdPanels;
st7701_lcd lcd(LCD_RST);
gt911_touch touch(TP_I2C_SDA, TP_I2C_SCL, TP_RST, TP_INT);
lv_disp_draw_buf_t drawBuf;
lv_color_t* frameA = nullptr;
lv_color_t* frameB = nullptr;
wattcycle::display::P4OverviewView overview;
wattcycle::display::P4DetailPages detailPages;
wattcycle::display::P4PanelBoard board;
wattcycle::telemetry::InMemoryTelemetryStore store;
wattcycle::time_sync::NtpClock ntpClock;
wattcycle::auth::NvsCredentialStore credentials;
wattcycle::auth::AuthService authService(credentials);
P4SdHistory history;
P4GuestAccess guestAccess;
P4MicLevel micLevel;
P4MeterCommands meterCommands;
P4ShellyConfigStore shellyConfig;
P4ShellySmokeConfigStore shellySmokeConfig;
P4SolarDayStore solarDayStore;
wattcycle::solar::SolarDayTracker solarDayTracker(&solarDayStore);
wattcycle::shelly::ShellyPlugHub shellyHub(&shellyConfig);
wattcycle::shelly::ShellySmokeHub shellySmokeHub(&shellySmokeConfig);
P4ShellyUdp shellyUdp(shellyHub, shellySmokeHub);
P4ShellyHistory shellyHistory(shellyHub);
EspHttpJsonClient tariffHttpClient;
TariffHubService tariffHub(tariffHttpClient);
wattcycle::web::EspWebGateway webGateway(store, authService, meterCommands, history);
wattcycle::esp_sys::EspHealthSampler health;
P4AuthTap authTap;
P4StaRadio radio;
wattcycle::ac5000::NullEcoflowAc5000Client ac5000Null;
EcoflowAc5000ModbusClient ac5000Modbus(P4_AC5000_HOST, P4_AC5000_PORT, P4_AC5000_UNIT);
wattcycle::ac5000::IEcoflowAc5000Client& ac5000Client =
    (P4_AC5000_HOST[0] != '\0')
        ? static_cast<wattcycle::ac5000::IEcoflowAc5000Client&>(ac5000Modbus)
        : static_cast<wattcycle::ac5000::IEcoflowAc5000Client&>(ac5000Null);
P4Ac5000Poll ac5000Poll(ac5000Client, store);
bool webNamed = false;

void ac5000ServiceTask(void* /*arg*/) {
  for (;;) {
    if (WiFi.status() == WL_CONNECTED) {
      ac5000Poll.loop(millis());
    }
    vTaskDelay(pdMS_TO_TICKS(200));
  }
}

void onAuthTap(void* /*user*/) {
  authService.onConfirmPressed();
}

void onAuthCancel(void* /*user*/) {
  authService.onCancelPressed();
}

void onAccountReset(void* /*user*/) {
  if (!authService.beginResetRequest()) {
    Serial.println("reset: no stored login");
    return;
  }
  Serial.println("reset: confirm on the panel");
}

void paintBoard() {
  board.gateway.guestOn = guestAccess.enabled();
  display::fillPlugsFields(board.plugs, shellyHub, millis());
  display::fillSmokeFields(board.smoke, shellySmokeHub, millis());
  display::fillTempoFields(board.tempo, tariffHub.tempo());
  board.home = display::buildP4HomeFlow(store, board.plugs);
  board.ac5000.streamPlugsW = board.home.streamPlugsW;
  overview.apply(board.overview);
  overview.applyHome(board.home);
  overview.applySmoke(board.smoke);
  overview.applyTempo(board.tempo);
  overview.setLinks(board.gateway.wifiUp,
                    board.gateway.bmsUp || board.gateway.ecoUp || board.gateway.solarUp ||
                        board.gateway.smartUp);
  detailPages.apply(board);
}

void applyHealth() {
  auto snap = health.snapshot();
  snap.coprocessorHeapKb = radio.coprocessorHeapKb();
  store.updateEspHealth(snap);
  store.setNtpSynced(ntpClock.isSynced());
  board.esp.cpu0 = snap.cpuCore0Percent;
  board.esp.cpu1 = snap.cpuCore1Percent;
  board.esp.tempC = static_cast<int>(snap.chipTemperatureC + 0.5f);
  board.esp.uptimeSec = static_cast<int>(snap.uptimeSeconds);
  board.esp.heapKb = static_cast<int>(snap.freeHeapBytes / 1024u);
}

void recordHistory() {
  if (!history.isReady() || !ntpClock.isSynced()) {
    return;
  }
  storage::HistorySample sample = {};
  sample.epochUtc = ntpClock.nowEpoch();
  storage::fillHistorySample(sample, store.battery(), store.solar(), store.ecoflow(),
                             store.smartMeter(), store.ac5000());
  history.append(sample);
}

void noteWebIdentity() {
  if (webNamed || board.esp.deviceMac[0] == '\0') {
    return;
  }
  webGateway.setDeviceIdentity("p4_hub", board.esp.deviceMac, P4_BMS_MAC, P4_SOLAR_MAC, P4_ECO_MAC,
                               P4_SMARTMETER_MAC);
  webNamed = true;
}

P4ScreenSleep screenSleep;
P4LiveView liveView;
P4CameraPage cameraPage;
i2c_master_bus_handle_t panelBus = nullptr;

void onMeterCommand(uint8_t command, void* /*user*/) {
  meterCommands.sendMeterCommand(command);
}

void onGuestToggle(void* /*user*/) {
  const bool next = !guestAccess.enabled();
  if (!guestAccess.setEnabled(next)) {
    Serial.println("guest: sd write failed");
    return;
  }
  Serial.printf("guest access %s\n", next ? "on" : "off");
  paintBoard();
}

void onPanelPage(uint8_t index, void* /*user*/) {
  const auto page = static_cast<display::HubPage>(index);
  detailPages.show(page);
  cameraPage.show(page == display::HubPage::Camera);
}

bool onFlushDone(esp_lcd_panel_handle_t panel, esp_lcd_dpi_panel_event_data_t* event, void* user) {
  (void)panel;
  (void)event;
  auto* drv = static_cast<lv_disp_drv_t*>(user);
  if (drv != nullptr) {
    lv_disp_flush_ready(drv);
  }
  return false;
}

void flushDisplay(lv_disp_drv_t* disp, const lv_area_t* area, lv_color_t* color) {
  (void)disp;
  lcd.lcd_draw_bitmap(area->x1, area->y1, area->x2 + 1, area->y2 + 1, &color->full);
}

void readTouch(lv_indev_drv_t* driver, lv_indev_data_t* data) {
  (void)driver;
  uint16_t x = 0;
  uint16_t y = 0;
  const bool pressed = touch.getTouch(&x, &y);
  if (screenSleep.suppressTouch(pressed) || !pressed) {
    data->state = LV_INDEV_STATE_REL;
    return;
  }
  data->state = LV_INDEV_STATE_PR;
  data->point.x = x;
  data->point.y = y;
}

bool startPanel() {
  i2c_master_bus_config_t busConfig = {};
  busConfig.i2c_port = I2C_NUM_1;
  busConfig.sda_io_num = static_cast<gpio_num_t>(TP_I2C_SDA);
  busConfig.scl_io_num = static_cast<gpio_num_t>(TP_I2C_SCL);
  busConfig.clk_source = I2C_CLK_SRC_DEFAULT;
  busConfig.glitch_ignore_cnt = 7;
  busConfig.flags.enable_internal_pullup = 1;
  panelBus = nullptr;
  i2c_new_master_bus(&busConfig, &panelBus);
  lcd.begin();
  touch.begin();
  lcd.get_handle(&lcdPanels);
  return lcdPanels.panel != nullptr;
}

bool startLvgl() {
  lv_init();
  const size_t bufferSize = sizeof(lv_color_t) * LCD_H_RES * LCD_V_RES;
  frameA = static_cast<lv_color_t*>(heap_caps_malloc(bufferSize, MALLOC_CAP_SPIRAM));
  frameB = static_cast<lv_color_t*>(heap_caps_malloc(bufferSize, MALLOC_CAP_SPIRAM));
  if (frameA == nullptr || frameB == nullptr) {
    return false;
  }
  lv_disp_draw_buf_init(&drawBuf, frameA, frameB, LCD_H_RES * LCD_V_RES);
  static lv_disp_drv_t dispDrv;
  lv_disp_drv_init(&dispDrv);
  dispDrv.hor_res = LCD_H_RES;
  dispDrv.ver_res = LCD_V_RES;
  dispDrv.flush_cb = flushDisplay;
  dispDrv.draw_buf = &drawBuf;
  lv_disp_drv_register(&dispDrv);
  static lv_indev_drv_t indevDrv;
  lv_indev_drv_init(&indevDrv);
  indevDrv.type = LV_INDEV_TYPE_POINTER;
  indevDrv.read_cb = readTouch;
  lv_indev_drv_register(&indevDrv);
  esp_lcd_dpi_panel_event_callbacks_t callbacks = {};
  callbacks.on_color_trans_done = onFlushDone;
  esp_lcd_dpi_panel_register_event_callbacks(lcdPanels.panel, &callbacks, &dispDrv);
  return true;
}

}  // namespace

void setupPanel() {
  Serial.begin(115200);
  if (!startPanel() || !startLvgl()) {
    Serial.println("panel start failed");
    return;
  }
  screenSleep.begin(lcd, touch, lcdPanels.panel);
  detailPages.mount(lv_scr_act());
  detailPages.setMeterCommandHandler(onMeterCommand, nullptr);
  detailPages.setGuestHandler(onGuestToggle, nullptr);
  detailPages.setResetHandler(onAccountReset, nullptr);
  cameraPage.mount(lv_scr_act(), liveView, micLevel);
  cameraPage.show(false);
  overview.setPageHandler(onPanelPage, nullptr);
  overview.mount(lv_scr_act(), "waiting for bridges");
  board = {};
  radio.begin(board, store);
  ntpClock.begin("CET-1CEST,M3.5.0,M10.5.0/3");
  authService.begin();
  history.begin();
  // Solar day baselines live on SD — begin only after history mounts the card.
  solarDayTracker.begin();
  radio.setSolarDayTracker(&solarDayTracker);
  xTaskCreatePinnedToCore(&ac5000ServiceTask, "p4ac5000", 8192, nullptr, 1, nullptr, 1);
  guestAccess.begin();
  shellyHub.begin();
  shellySmokeHub.begin();
  shellyUdp.begin();
  P4WebPublish webFiles;
  if (webFiles.install()) {
    webGateway.useFiles(SD_MMC);
  }
  authTap.mount(lv_scr_act());
  authTap.setHandler(onAuthTap, nullptr);
  authTap.setCancelHandler(onAuthCancel, nullptr);
  webGateway.setGuestAccess(guestAccess);
  webGateway.setMicGain(micLevel);
  webGateway.setShellyPlugs(shellyHub, &shellyHistory);
  webGateway.setShellySmoke(shellySmokeHub);
  webGateway.setTariffHub(tariffHub);
  webGateway.setDeviceIdentity("p4_hub", "", P4_BMS_MAC, P4_SOLAR_MAC, P4_ECO_MAC,
                               P4_SMARTMETER_MAC);
  if (!webGateway.begin(6789)) {
    Serial.println("web fs failed");
  }
  store.setWebPort(6789);
  liveView.begin(panelBus, authService);
  health.begin();
  paintBoard();
  screenSleep.arm();
  Serial.println("overview ready");
}

void noteStorage() {
  static uint32_t nextMs = 0;
  const uint32_t now = millis();
  if (nextMs != 0 && static_cast<int32_t>(now - nextMs) < 0) {
    return;
  }
  nextMs = now + 5000;
  uint32_t usedMb = 0;
  uint32_t totalMb = 0;
  const bool ready = history.storage(usedMb, totalMb);
  const bool changed = ready != board.esp.sdReady || static_cast<int>(usedMb) != board.esp.sdUsedMb ||
                       static_cast<int>(totalMb) != board.esp.sdTotalMb;
  board.esp.sdReady = ready;
  board.esp.sdUsedMb = static_cast<int>(usedMb);
  board.esp.sdTotalMb = static_cast<int>(totalMb);
  overview.setStorage(ready, board.esp.sdUsedMb, board.esp.sdTotalMb);
  if (changed) {
    paintBoard();
  }
}

void loopPanel() {
  const uint32_t nowMs = millis();
  const std::time_t epoch = ntpClock.isSynced() ? ntpClock.nowEpoch() : 0;
  shellyUdp.loop(nowMs, epoch);
  bool dirty = radio.loop(board);
  if (ac5000Poll.consumeDirty()) {
    display::fillP4LiveBoard(board, store);
    dirty = true;
  }
  ntpClock.loop(board.gateway.wifiUp);
  // Publish NTP to the store every loop so the radio-task solar soft-day enrich
  // does not wait on the 1 Hz health sampler.
  store.setNtpSynced(ntpClock.isSynced());
  if (dirty) {
    paintBoard();
  }
  if (health.sample()) {
    applyHealth();
    paintBoard();
  }
  if (shellyHub.consumeDirty() || shellySmokeHub.consumeDirty()) {
    paintBoard();
  }
  recordHistory();
  shellyHistory.append(epoch, nowMs);
  {
    const auto before = tariffHub.tempo();
    tariffHub.loop(nowMs, static_cast<uint32_t>(epoch), board.gateway.wifiUp);
    const auto after = tariffHub.tempo();
    if (before.today != after.today || before.tomorrow != after.tomorrow ||
        before.fetchedAtEpoch != after.fetchedAtEpoch) {
      paintBoard();
    }
  }
  authTap.apply(authService.prompt().kind);
  noteWebIdentity();
  webGateway.loop();
  noteStorage();
  cameraPage.tick();
  screenSleep.holdDark(liveView.wantsBlank());
  const bool woke = screenSleep.pollWake();
  screenSleep.blankIfIdle();
  if (screenSleep.screenOn() && !woke) {
    overview.refreshClock();
    lv_timer_handler();
  }
  delay(5);
}

}  // namespace wattcycle::panel
