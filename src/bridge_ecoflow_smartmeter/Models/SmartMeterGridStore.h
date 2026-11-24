#pragma once

#include "bridge_ecoflow_smartmeter/Models/SmartMeterTelemetry.h"
#include "bridge_ecoflow_smartmeter/Protocol/SmartMeterDisplayPropertyDecoder.h"

#include <cstddef>
#include <cstdint>
#include <mutex>

namespace ecoflow_smartmeter::models {

/// Cross-task store for decoded ES81 grid telemetry (BLE task → UI / ESP-NOW).
class SmartMeterGridStore {
 public:
  /// NimBLE / auth callback trampoline — `user` must be this store.
  static void onDisplayUpload(void* user, const uint8_t* payload, size_t length);
  /// Clear decoded values (e.g. after BLE session reset).
  void clear();
  /// Copy latest snapshot under the store mutex.
  SmartMeterTelemetry snapshot() const;
  /// Count of successful grid merges since boot / clear.
  uint32_t mergeCount() const;

 private:
  void mergeUpload(const uint8_t* payload, size_t length);

  mutable std::mutex mutex_;
  protocol::SmartMeterDisplayPropertyDecoder decoder_{};
  SmartMeterTelemetry telemetry_{};
  uint32_t mergeCount_ = 0;
};

}  // namespace ecoflow_smartmeter::models
