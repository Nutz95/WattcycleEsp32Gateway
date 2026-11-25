#pragma once

namespace wattcycle::solar {

/// Soft day totals derived from lifetime Wh/Ah minus UTC baselines.
struct SolarDaySample {
  float energyWhToday = 0.0f;
  float capacityAhToday = 0.0f;
};

}  // namespace wattcycle::solar
