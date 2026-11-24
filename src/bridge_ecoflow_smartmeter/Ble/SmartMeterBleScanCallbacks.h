#pragma once

#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleScanHit.h"

#include <NimBLEDevice.h>

namespace ecoflow_smartmeter::ble {

/// NimBLE scan sink: keep the strongest Smart Meter hit + nearby dump stats.
class SmartMeterBleScanCallbacks : public NimBLEScanCallbacks {
 public:
  /// Reset hit / counters before a scan pass.
  void clear();
  /// True when at least one matching advertisement was seen.
  bool hasHit() const;
  /// Strongest matching advertisement so far.
  const SmartMeterBleScanHit& hit() const;
  /// Total advertisements processed this pass (any device).
  uint32_t seenCount() const;
  /// Distinct addresses logged this pass (capped dump).
  uint32_t loggedCount() const;
  /// NimBLE scan result callback.
  void onResult(const NimBLEAdvertisedDevice* advertisedDevice) override;

 private:
  static constexpr size_t kMaxLogged = 24;

  SmartMeterBleScanHit hit_{};
  uint32_t seenCount_ = 0;
  uint32_t loggedCount_ = 0;
  char loggedAddresses_[kMaxLogged][18] = {};
};

}  // namespace ecoflow_smartmeter::ble
