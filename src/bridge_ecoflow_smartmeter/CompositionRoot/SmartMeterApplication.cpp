#include "bridge_ecoflow_smartmeter/CompositionRoot/SmartMeterApplication.h"

#include "bridge_ecoflow_smartmeter/Config/SmartMeterTimingConstants.h"
#include "bridge_ecoflow_smartmeter/Display/SmartMeterDongleLink.h"

#include <Arduino.h>

namespace ecoflow_smartmeter::composition {

using ecoflow_smartmeter::config::SmartMeterTimingConstants;

SmartMeterApplication::SmartMeterApplication(
    const ecoflow::config::AppConfig& appConfig, ecoflow::ble::IEcoFlowBleClient& bleClient,
    models::SmartMeterGridStore& gridStore, espnow_tx::ISmartMeterEspNowPublisher& espNowPublisher,
    ecoflow::esp_sys::EspHealthSampler& espHealth, display::SmartMeterStatusDisplay& statusDisplay,
    boards::input::IButtonSource& buttonSource)
    : appConfig_(appConfig),
      bleClient_(bleClient),
      gridStore_(gridStore),
      espNowPublisher_(espNowPublisher),
      espHealth_(espHealth),
      statusDisplay_(statusDisplay),
      buttonSource_(buttonSource) {}

bool SmartMeterApplication::begin() {
  Serial.println(F("EcoFlow Smart Meter bridge — BLE auth + EFSM ESP-NOW"));
  Serial.printf("Config ble=%s serial=%s userId=%s peer=%s\n",
                (appConfig_.ecoflowBleAddress && appConfig_.ecoflowBleAddress[0]) ? "yes" : "NO",
                (appConfig_.ecoflowSerial && appConfig_.ecoflowSerial[0]) ? "yes" : "NO",
                (appConfig_.ecoflowUserId && appConfig_.ecoflowUserId[0]) ? "yes" : "NO",
                (appConfig_.espNowPeerMac && appConfig_.espNowPeerMac[0]) ? "yes" : "no");

  buttonSource_.begin();
  espHealth_.begin();
  statusDisplay_.begin();
  lastInputMs_ = millis();

  display::SmartMeterDongleLink link = buildLink();
  statusDisplay_.render(false, false, models::SmartMeterTelemetry{}, "boot", link,
                        espHealth_.snapshot());

  if (appConfig_.espNowPeerMac != nullptr && appConfig_.espNowPeerMac[0] != '\0') {
    if (!espNowPublisher_.begin(appConfig_.wifiSsid, appConfig_.espNowPeerMac,
                                appConfig_.espNowChannel, appConfig_.espNowPmk)) {
      Serial.printf("[efsm] ESP-NOW begin failed: %s\n", espNowPublisher_.lastError());
    }
  } else {
    Serial.println(F("[efsm] ESP-NOW skipped (set ESPNOW_PEER_MAC)"));
  }

  startBleTask();
  lastHeartbeatMs_ = millis();
  lastPublishMs_ = millis();
  lastUiMs_ = millis();
  return true;
}

void SmartMeterApplication::startBleTask() {
  xTaskCreatePinnedToCore(&SmartMeterApplication::bleTaskTrampoline, "efsmBle",
                          SmartMeterTimingConstants::kBleTaskStackWords, this,
                          SmartMeterTimingConstants::kBleTaskPriority, &bleTaskHandle_,
                          SmartMeterTimingConstants::kRadioCoreId);
}

void SmartMeterApplication::bleTaskTrampoline(void* context) {
  auto* self = static_cast<SmartMeterApplication*>(context);
  self->bleTaskLoop();
}

void SmartMeterApplication::bleTaskLoop() {
  if (!bleClient_.begin(appConfig_.ecoflowBleAddress, appConfig_.ecoflowSerial,
                        appConfig_.ecoflowUserId)) {
    Serial.printf("[efsm] BLE begin failed: %s\n", bleClient_.lastError());
  }
  for (;;) {
    bleClient_.loop();
    vTaskDelay(pdMS_TO_TICKS(20));
  }
}

models::SmartMeterTelemetry SmartMeterApplication::telemetryFromStore() const {
  return gridStore_.snapshot();
}

display::SmartMeterDongleLink SmartMeterApplication::buildLink() const {
  display::SmartMeterDongleLink link;
  link.espNowReady = espNowPublisher_.isReady();
  link.channel = static_cast<uint8_t>(appConfig_.espNowChannel);
  link.peerMac = appConfig_.espNowPeerMac;
  return link;
}

void SmartMeterApplication::printHeartbeat(uint32_t nowMs) {
  ++heartbeatCount_;
  const auto snap = bleClient_.snapshot();
  const auto tel = telemetryFromStore();
  Serial.printf(
      "[efsm hb %lu] ble=%s auth=%s notify=%lu tel=%lu grid=%s%dW merges=%lu err='%s'\n",
      static_cast<unsigned long>(heartbeatCount_), snap.connected ? "up" : "down",
      snap.authenticated ? "ok" : "--", static_cast<unsigned long>(snap.notifyCount),
      static_cast<unsigned long>(snap.telemetryCount), tel.powerValid ? "" : "?",
      static_cast<int>(tel.gridPowerW), static_cast<unsigned long>(gridStore_.mergeCount()),
      snap.lastError);
  (void)nowMs;
}

void SmartMeterApplication::maybePublishEspNow(uint32_t nowMs) {
  if (!espNowPublisher_.isReady()) {
    return;
  }
  if (lastPublishMs_ != 0 && (nowMs - lastPublishMs_) < SmartMeterTimingConstants::kEspNowPublishMs) {
    return;
  }
  lastPublishMs_ = nowMs;
  espHealth_.sample();
  const auto snap = bleClient_.snapshot();
  espNowPublisher_.publish(telemetryFromStore(), snap.connected, snap.authenticated,
                           snap.telemetryCount, snap.lastError, espHealth_.snapshot());
}

void SmartMeterApplication::refreshUi(uint32_t nowMs) {
  if (displayAsleep_) {
    return;
  }
  if (lastUiMs_ != 0 && (nowMs - lastUiMs_) < SmartMeterTimingConstants::kUiRefreshMs) {
    return;
  }
  lastUiMs_ = nowMs;
  espHealth_.sample();
  const auto snap = bleClient_.snapshot();
  statusDisplay_.render(snap.connected, snap.authenticated, telemetryFromStore(), snap.lastError,
                        buildLink(), espHealth_.snapshot());
}

void SmartMeterApplication::sleepDisplay() {
  if (displayAsleep_) {
    return;
  }
  displayAsleep_ = true;
  statusDisplay_.setBacklight(false);
}

void SmartMeterApplication::wakeDisplay(uint32_t nowMs) {
  lastInputMs_ = nowMs;
  if (!displayAsleep_) {
    return;
  }
  displayAsleep_ = false;
  statusDisplay_.setBacklight(true);
  lastUiMs_ = 0;
}

void SmartMeterApplication::maybeSleepDisplay(uint32_t nowMs) {
  if (displayAsleep_ || !statusDisplay_.isBacklightOn()) {
    return;
  }
  if ((nowMs - lastInputMs_) >= SmartMeterTimingConstants::kDisplaySleepMs) {
    sleepDisplay();
  }
}

void SmartMeterApplication::handleButtons(uint32_t nowMs) {
  const auto event = buttonSource_.poll(nowMs);
  if (!event.anyPress) {
    return;
  }
  if (displayAsleep_) {
    wakeDisplay(nowMs);
    return;
  }
  lastInputMs_ = nowMs;
  if (event.action == boards::input::ButtonAction::Sleep) {
    sleepDisplay();
    return;
  }
  if (event.action == boards::input::ButtonAction::Previous) {
    statusDisplay_.previousPage();
  } else if (event.action == boards::input::ButtonAction::Next) {
    statusDisplay_.nextPage();
  }
  lastUiMs_ = 0;
}

void SmartMeterApplication::loop() {
  const uint32_t now = millis();
  const auto snap = bleClient_.snapshot();
  if (wasAuthenticated_ && !snap.authenticated) {
    gridStore_.clear();
  }
  wasAuthenticated_ = snap.authenticated;

  if ((now - lastHeartbeatMs_) >= SmartMeterTimingConstants::kHeartbeatMs) {
    lastHeartbeatMs_ = now;
    printHeartbeat(now);
  }
  maybePublishEspNow(now);
  handleButtons(now);
  maybeSleepDisplay(now);
  refreshUi(now);
  delay(SmartMeterTimingConstants::kAppLoopDelayMs);
}

}  // namespace ecoflow_smartmeter::composition
