#pragma once

#include "Esp/EspHealthSnapshot.h"
#include "bridge_ecoflow_smartmeter/Models/SmartMeterTelemetry.h"

#include <cstdint>

namespace ecoflow_smartmeter::espnow_tx {

/// ESP-NOW TX of EFSM frames to the hub peer.
class ISmartMeterEspNowPublisher {
 public:
  virtual ~ISmartMeterEspNowPublisher() = default;

  /// Lock Wi-Fi channel + add hub peer (optional PMK).
  virtual bool begin(const char* wifiSsid, const char* peerMac, uint8_t fixedChannel = 0,
                     const char* pmk = "") = 0;
  /// True after radio + peer are ready.
  virtual bool isReady() const = 0;
  /// Send one EFSM telemetry frame.
  virtual void publish(const models::SmartMeterTelemetry& telemetry, bool bleConnected,
                       bool bleAuthenticated, uint32_t telemetryCount, const char* lastError,
                       const ecoflow::esp_sys::EspHealthSnapshot& health) = 0;
  /// Last begin/publish error string.
  virtual const char* lastError() const = 0;
};

}  // namespace ecoflow_smartmeter::espnow_tx
