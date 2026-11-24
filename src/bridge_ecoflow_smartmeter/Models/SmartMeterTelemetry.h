#pragma once

#include <cstdint>

namespace ecoflow_smartmeter::models {

/// Read-only Smart Meter fields we forward over ESP-NOW.
struct SmartMeterTelemetry {
  int16_t gridPowerW = 0;     // +import / −export when known
  uint32_t gridEnergyWh = 0;  // today active energy when known
  bool powerValid = false;
  bool energyValid = false;
};

}  // namespace ecoflow_smartmeter::models
