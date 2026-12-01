#pragma once

#include "Solar/ISolarDayPersist.h"

namespace wattcycle::panel {

/// Solar day baselines + last-seen totals in `/solar.day` on the SD card.
class P4SolarDayStore : public solar::ISolarDayPersist {
 public:
  bool load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh, float& lastWh,
            float& lastAh) override;
  bool save(uint32_t dayYyyymmdd, float baselineWh, float baselineAh, float lastWh,
            float lastAh) override;
};

}  // namespace wattcycle::panel
