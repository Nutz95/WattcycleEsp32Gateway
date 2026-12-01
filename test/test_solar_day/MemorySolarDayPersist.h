#pragma once

#include "Solar/ISolarDayPersist.h"

namespace wattcycle::solar {

/// In-RAM persist for SolarDayTracker unit tests.
class MemorySolarDayPersist : public ISolarDayPersist {
 public:
  bool load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh, float& lastWh,
            float& lastAh) override {
    if (!have_) {
      dayYyyymmdd = 0;
      baselineWh = 0.0f;
      baselineAh = 0.0f;
      lastWh = 0.0f;
      lastAh = 0.0f;
      return false;
    }
    dayYyyymmdd = day_;
    baselineWh = wh_;
    baselineAh = ah_;
    lastWh = lastWh_;
    lastAh = lastAh_;
    return true;
  }

  bool save(uint32_t dayYyyymmdd, float baselineWh, float baselineAh, float lastWh,
            float lastAh) override {
    day_ = dayYyyymmdd;
    wh_ = baselineWh;
    ah_ = baselineAh;
    lastWh_ = lastWh;
    lastAh_ = lastAh;
    have_ = true;
    saves_ += 1;
    return true;
  }

  uint32_t saves() const {
    return saves_;
  }

  float lastWh() const {
    return lastWh_;
  }

 private:
  bool have_ = false;
  uint32_t day_ = 0;
  float wh_ = 0.0f;
  float ah_ = 0.0f;
  float lastWh_ = 0.0f;
  float lastAh_ = 0.0f;
  uint32_t saves_ = 0;
};

}  // namespace wattcycle::solar
