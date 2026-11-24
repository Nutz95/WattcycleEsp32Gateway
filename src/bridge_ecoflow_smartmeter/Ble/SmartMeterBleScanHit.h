#pragma once

#include <cstdint>

namespace ecoflow_smartmeter::ble {

/// One matching Smart Meter advertisement (MAC + type for later connect).
struct SmartMeterBleScanHit {
  char address[18] = {};
  uint8_t addressType = 0;
  int32_t rssi = 0;
  char name[32] = {};
  bool valid = false;
};

}  // namespace ecoflow_smartmeter::ble
