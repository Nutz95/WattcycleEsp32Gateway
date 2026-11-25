#pragma once

#include "Solar/ISolarDayPersist.h"

namespace wattcycle::panel {

/// Solar day baselines in `/solar.day` on the SD card.
class P4SolarDayStore : public solar::ISolarDayPersist {
 public:
  bool load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh) override;
  bool save(uint32_t dayYyyymmdd, float baselineWh, float baselineAh) override;
};

}  // namespace wattcycle::panel
