#pragma once

#include "Config/AppConfig.h"
#include "EcoFlow/Ble/IEcoFlowBleClient.h"
#include "Esp/EspHealthSampler.h"
#include "boards/common/IButtonSource.h"
#include "bridge_ecoflow_smartmeter/Display/SmartMeterStatusDisplay.h"
#include "bridge_ecoflow_smartmeter/EspNow/ISmartMeterEspNowPublisher.h"
#include "bridge_ecoflow_smartmeter/Models/SmartMeterGridStore.h"
#include "bridge_ecoflow_smartmeter/Models/SmartMeterTelemetry.h"

#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include <cstdint>

namespace ecoflow_smartmeter::composition {

/// BLE (reuse V3 auth) + ES81 grid decode + EFSM ESP-NOW + LilyGO status UI.
class SmartMeterApplication {
 public:
  /// Wire config + BLE + grid store + ESP-NOW + health + display + button.
  SmartMeterApplication(const ecoflow::config::AppConfig& appConfig,
                        ecoflow::ble::IEcoFlowBleClient& bleClient,
                        models::SmartMeterGridStore& gridStore,
                        espnow_tx::ISmartMeterEspNowPublisher& espNowPublisher,
                        ecoflow::esp_sys::EspHealthSampler& espHealth,
                        display::SmartMeterStatusDisplay& statusDisplay,
                        boards::input::IButtonSource& buttonSource);

  /// Start UI, ESP-NOW, BLE task.
  bool begin();
  /// ESP-NOW publish + heartbeat + button / sleep (BLE on PRO_CPU task).
  void loop();

 private:
  void startBleTask();
  static void bleTaskTrampoline(void* context);
  void bleTaskLoop();
  void printHeartbeat(uint32_t nowMs);
  void maybePublishEspNow(uint32_t nowMs);
  void refreshUi(uint32_t nowMs);
  void handleButtons(uint32_t nowMs);
  void maybeSleepDisplay(uint32_t nowMs);
  void sleepDisplay();
  void wakeDisplay(uint32_t nowMs);
  models::SmartMeterTelemetry telemetryFromStore() const;
  display::SmartMeterDongleLink buildLink() const;

  ecoflow::config::AppConfig appConfig_;
  ecoflow::ble::IEcoFlowBleClient& bleClient_;
  models::SmartMeterGridStore& gridStore_;
  espnow_tx::ISmartMeterEspNowPublisher& espNowPublisher_;
  ecoflow::esp_sys::EspHealthSampler& espHealth_;
  display::SmartMeterStatusDisplay& statusDisplay_;
  boards::input::IButtonSource& buttonSource_;
  uint32_t lastHeartbeatMs_ = 0;
  uint32_t lastPublishMs_ = 0;
  uint32_t lastUiMs_ = 0;
  uint32_t lastInputMs_ = 0;
  uint32_t heartbeatCount_ = 0;
  bool displayAsleep_ = false;
  bool wasAuthenticated_ = false;
  TaskHandle_t bleTaskHandle_ = nullptr;
};

}  // namespace ecoflow_smartmeter::composition
