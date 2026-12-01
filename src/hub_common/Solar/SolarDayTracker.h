#pragma once

#include "Solar/ISolarDayPersist.h"
#include "Solar/SolarDaySample.h"

#include <ctime>
#include <cstdint>

namespace wattcycle::solar {

/// Soft UTC-day Wh/Ah totals for the XT369P lifetime counters (Shelly-style).
class SolarDayTracker {
 public:
  explicit SolarDayTracker(ISolarDayPersist* persist = nullptr);

  /// Load baselines / last-seen from the optional persist store.
  void begin();
  /// Update baselines / today from a meter sample. Needs a valid UTC epoch.
  SolarDaySample onSample(std::time_t epochUtc, float energyWh, float capacityAh);
  /// Latest energy produced since the UTC day baseline.
  float energyWhToday() const;
  /// Latest capacity since the UTC day baseline.
  float capacityAhToday() const;

 private:
  uint32_t dayKey(std::time_t epochUtc) const;
  void rollDayIfNeeded(std::time_t epochUtc, float energyWh, float capacityAh);
  bool persistState(bool force);

  ISolarDayPersist* persist_;
  uint32_t dayYyyymmdd_ = 0;
  float baselineWh_ = 0.0f;
  float baselineAh_ = 0.0f;
  float lastWh_ = 0.0f;
  float lastAh_ = 0.0f;
  bool hasBaseline_ = false;
  bool hasLast_ = false;
  float energyWhToday_ = 0.0f;
  float capacityAhToday_ = 0.0f;
  std::time_t lastPersistEpoch_ = 0;
};

}  // namespace wattcycle::solar
