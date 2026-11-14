#pragma once

#include "Config/AppConfig.h"
#include "Esp/IBoardReboot.h"
#include "Meter/Spp/ISppMeterClient.h"
#include "Telemetry/ITelemetryStore.h"

namespace xt369p::telemetry {

/// Owns SPP connect / reconnect / decode on the radio core.
class TelemetryPoller {
 public:
  TelemetryPoller(meter::ISppMeterClient& client, ITelemetryStore& store,
                  const config::AppConfig& config, esp_board::IBoardReboot& reboot);

  void begin();
  /// Start Classic BT after Wi-Fi driver init (avoids ESP_ERR_NO_MEM on wifi task).
  void enableRadio();
  void loop();

 private:
  void ensureConnected(uint32_t nowMs);
  void maybeRequestStaleReboot(uint32_t nowMs);
  void drainCommands();
  const char* targetLabel() const;

  meter::ISppMeterClient& client_;
  ITelemetryStore& store_;
  config::AppConfig config_;
  esp_board::IBoardReboot& reboot_;
  uint32_t lastConnectAttemptMs_ = 0;
  /// millis() when SPP last went (or stayed) offline; 0 while linked.
  uint32_t disconnectedSinceMs_ = 0;
  uint8_t addressFailures_ = 0;
  bool started_ = false;
  char targetLabel_[32] = {};
};

}  // namespace xt369p::telemetry
