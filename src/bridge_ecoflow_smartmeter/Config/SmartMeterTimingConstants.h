#pragma once

#include <cstdint>

namespace ecoflow_smartmeter::config {

struct SmartMeterTimingConstants {
  static constexpr uint32_t kHeartbeatMs = 5000;
  static constexpr uint32_t kEspNowPublishMs = 2000;
  static constexpr uint32_t kUiRefreshMs = 700;
  static constexpr uint32_t kDisplaySleepMs = 60000;
  static constexpr uint32_t kAppLoopDelayMs = 20;
  static constexpr uint32_t kBleTaskStackWords = 8192;
  static constexpr uint32_t kBleTaskPriority = 1;
  static constexpr int kRadioCoreId = 0;
};

}  // namespace ecoflow_smartmeter::config
