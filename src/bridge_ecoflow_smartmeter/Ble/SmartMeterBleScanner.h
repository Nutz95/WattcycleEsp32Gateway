#pragma once

#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleScanCallbacks.h"
#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleScanHit.h"

#include <cstdint>

namespace ecoflow_smartmeter::ble {

/// Passive-only NimBLE scanner for EcoFlow Smart Meter advertisements.
class SmartMeterBleScanner {
 public:
  /// Init NimBLE stack (call once).
  void begin();
  /// Run one scan window; returns true when a Smart Meter ad was stored.
  bool scanOnce(uint32_t durationMs);
  /// Last successful hit (valid only after scanOnce returned true).
  const SmartMeterBleScanHit& lastHit() const;

 private:
  SmartMeterBleScanCallbacks callbacks_{};
  bool begun_ = false;
};

}  // namespace ecoflow_smartmeter::ble
