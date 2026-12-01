#pragma once

#include "Solar/ISolarDayPersist.h"

namespace wattcycle::solar {

/// No-op persist for hosts without an SD card and for unit tests.
class NullSolarDayPersist : public ISolarDayPersist {
 public:
  bool load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh, float& lastWh,
            float& lastAh) override {
    dayYyyymmdd = 0;
    baselineWh = 0.0f;
    baselineAh = 0.0f;
    lastWh = 0.0f;
    lastAh = 0.0f;
    return false;
  }

  bool save(uint32_t /*dayYyyymmdd*/, float /*baselineWh*/, float /*baselineAh*/, float /*lastWh*/,
            float /*lastAh*/) override {
    return true;
  }
};

}  // namespace wattcycle::solar
