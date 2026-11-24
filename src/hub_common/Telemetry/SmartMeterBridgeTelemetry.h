#pragma once

#include <cstdint>

#include "Telemetry/EspHealth.h"

namespace wattcycle::telemetry {

/// Latest EcoFlow Smart Meter (ES81) snapshot bridged via ESP-NOW (EFSM).
struct SmartMeterBridgeTelemetry {
  bool linkFresh = false;
  bool bleConnected = false;
  bool powerValid = false;
  bool energyValid = false;
  bool espNowEncrypted = false;
  bool bridgeEspValid = false;
  int16_t gridPowerW = 0;
  uint32_t gridEnergyWh = 0;
  uint32_t seq = 0;
  uint32_t telemetryCount = 0;
  uint32_t receivedAtMs = 0;
  char lastError[64] = {};
  EspHealth bridgeEsp{};
};

}  // namespace wattcycle::telemetry
