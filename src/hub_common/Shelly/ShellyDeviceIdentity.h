#pragma once

#include "Shelly/ShellyPlugFeed.h"
#include "Shelly/ShellyPlugLimits.h"

namespace wattcycle::shelly {

/// Whitelist entry shared by Shelly plugs and smoke detectors.
struct ShellyDeviceIdentity {
  char id[kShellyIdCapacity] = {};
  char name[kShellyNameCapacity] = {};
  /// Plug feed only; smoke detectors ignore and keep Grid.
  ShellyPlugFeed feed = ShellyPlugFeed::Grid;
};

}  // namespace wattcycle::shelly

