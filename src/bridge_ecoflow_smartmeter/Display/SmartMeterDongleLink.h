#pragma once

#include <cstdint>

namespace ecoflow_smartmeter::display {

/// ESP-NOW + radio chrome for the Smart Meter dongle UI.
struct SmartMeterDongleLink {
  bool espNowReady = false;
  uint8_t channel = 0;
  const char* peerMac = nullptr;
};

}  // namespace ecoflow_smartmeter::display
