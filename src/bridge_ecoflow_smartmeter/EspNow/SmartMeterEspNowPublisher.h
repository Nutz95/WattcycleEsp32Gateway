#pragma once

#include "bridge_ecoflow_smartmeter/EspNow/ISmartMeterEspNowPublisher.h"

#include <cstdint>

namespace ecoflow_smartmeter::espnow_tx {

/// EFSM ESP-NOW TX adapter (STA channel lock + optional PMK).
class SmartMeterEspNowPublisher : public ISmartMeterEspNowPublisher {
 public:
  /// Bring up STA radio + ESP-NOW peer.
  bool begin(const char* wifiSsid, const char* peerMac, uint8_t fixedChannel = 0,
             const char* pmk = "") override;
  /// True after peer + radio init succeeded.
  bool isReady() const override;
  /// Pack and send one EFSM frame.
  void publish(const models::SmartMeterTelemetry& telemetry, bool bleConnected,
               bool bleAuthenticated, uint32_t telemetryCount, const char* lastError,
               const ecoflow::esp_sys::EspHealthSnapshot& health) override;
  /// Last begin/publish setup error.
  const char* lastError() const override;

 private:
  uint8_t resolveChannel(const char* wifiSsid, uint8_t fixedChannel) const;
  bool initRadio(const char* wifiSsid, uint8_t fixedChannel);
  bool addPeer(const char* pmk);

  bool ready_ = false;
  bool encrypt_ = false;
  uint8_t channel_ = 0;
  uint8_t peerMac_[6] = {};
  uint32_t seq_ = 0;
  char lastError_[48] = {};
};

}  // namespace ecoflow_smartmeter::espnow_tx
