#pragma once

#include "Solar/SolarDayTracker.h"
#include "Telemetry/ITelemetryStore.h"

namespace wattcycle::panel {

/// Soft UTC-day Wh/Ah on the store. Requires NTP-synced status from the UI loop.
bool enrichSolarDayOnStore(telemetry::ITelemetryStore& store, solar::SolarDayTracker& tracker);

}  // namespace wattcycle::panel
