#pragma once

#include "Telemetry/Ac5000Telemetry.h"

#include <cstddef>
#include <cstdint>

namespace wattcycle::ac5000 {

/// Decode the 9-register system block (40519..40527) into an Ac5000 snapshot.
bool decodeSysHoldingBlock(const uint16_t* registers, size_t count,
                           wattcycle::telemetry::Ac5000Telemetry& out);

}  // namespace wattcycle::ac5000
