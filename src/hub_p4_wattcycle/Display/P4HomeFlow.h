#pragma once

#include "Shelly/ShellyPlugLimits.h"

#include <cstdint>

namespace wattcycle::display {

/// House energy overview: Smart Meter grid, plugs, AC5000 battery W, and residual Other.
struct P4HomeFlow {
  bool gridValid = false;
  bool gridLink = false;
  int gridW = 0;
  bool plugsActive = false;
  int plugsW = 0;
  int streamPlugsW = 0;
  uint8_t plugCount = 0;
  char plugNames[shelly::kMaxShellyPlugs][shelly::kShellyNameCapacity] = {};
  int plugWatts[shelly::kMaxShellyPlugs] = {};
  bool plugOnline[shelly::kMaxShellyPlugs] = {};
  bool plugStreamAc[shelly::kMaxShellyPlugs] = {};
  bool ac5000Link = false;
  bool ac5000Valid = false;
  bool ac5000Active = false;
  int ac5000W = 0;
  bool otherActive = false;
  int otherW = 0;
};

}  // namespace wattcycle::display
