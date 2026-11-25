#pragma once

#include <cstdint>

namespace wattcycle::telemetry {

/// Latest STREAM AC 5000 / STREAM 5000 Series snapshot via local Modbus TCP (read-only).
struct Ac5000Telemetry {
  bool linkFresh = false;
  bool meterValid = false;
  uint8_t socPercent = 0;
  /// System battery power W: + charge / − discharge (EcoFlow Local API sign).
  int16_t batteryPowerW = 0;
  /// System grid power W at the STREAM (+ import / − export).
  int16_t gridPowerW = 0;
  /// System PV power W.
  int16_t pvPowerW = 0;
  /// System consumption (house load) W as reported by STREAM.
  int16_t consumptionW = 0;
  uint32_t receivedAtMs = 0;
  char lastError[48] = {};
};

}  // namespace wattcycle::telemetry
