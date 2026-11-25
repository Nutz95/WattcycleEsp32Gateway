#pragma once

#include "Solar/ISolarDayPersist.h"

namespace wattcycle::solar {

/// In-RAM persist for SolarDayTracker unit tests.
class MemorySolarDayPersist : public ISolarDayPersist {
 public:
  bool load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh) override {
    if (!have_) {
      dayYyyymmdd = 0;
      baselineWh = 0.0f;
      baselineAh = 0.0f;
      return false;
    }
    dayYyyymmdd = day_;
    baselineWh = wh_;
    baselineAh = ah_;
    return true;
  }

  bool save(uint32_t dayYyyymmdd, float baselineWh, float baselineAh) override {
    day_ = dayYyyymmdd;
    wh_ = baselineWh;
    ah_ = baselineAh;
    have_ = true;
    saves_ += 1;
    return true;
  }

  uint32_t saves() const {
    return saves_;
  }

 private:
  bool have_ = false;
  uint32_t day_ = 0;
  float wh_ = 0.0f;
  float ah_ = 0.0f;
  uint32_t saves_ = 0;
};

}  // namespace wattcycle::solar
