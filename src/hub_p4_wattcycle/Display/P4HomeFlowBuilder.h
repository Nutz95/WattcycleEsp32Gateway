#pragma once

#include "Display/P4HomeFlow.h"
#include "Display/P4PlugsFields.h"
#include "Telemetry/ITelemetryStore.h"

namespace wattcycle::display {

/// Build the house flow from Smart Meter + plugs + AC5000 battery watts.
P4HomeFlow buildP4HomeFlow(const telemetry::ITelemetryStore& store, const P4PlugsFields& plugs);

}  // namespace wattcycle::display
