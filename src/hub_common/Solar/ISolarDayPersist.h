#pragma once

#include <cstdint>

namespace wattcycle::solar {

/// Persist UTC day key and Wh/Ah baselines (SD on the P4).
class ISolarDayPersist {
 public:
  virtual ~ISolarDayPersist() = default;
  /// Load day YYYYMMDD UTC and baselines. Returns false when nothing stored.
  virtual bool load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh) = 0;
  /// Replace the persisted day key and baselines.
  virtual bool save(uint32_t dayYyyymmdd, float baselineWh, float baselineAh) = 0;
};

}  // namespace wattcycle::solar
