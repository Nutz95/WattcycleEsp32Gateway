#pragma once

#include <cstdint>

namespace wattcycle::solar {

/// Persist UTC day key, day baselines, and last-seen meter totals (SD on the P4).
class ISolarDayPersist {
 public:
  virtual ~ISolarDayPersist() = default;
  /// Load day YYYYMMDD UTC, start-of-day baselines, and last-seen counters.
  virtual bool load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh, float& lastWh,
                    float& lastAh) = 0;
  /// Replace the persisted day key, baselines, and last-seen counters.
  virtual bool save(uint32_t dayYyyymmdd, float baselineWh, float baselineAh, float lastWh,
                    float lastAh) = 0;
};

}  // namespace wattcycle::solar
