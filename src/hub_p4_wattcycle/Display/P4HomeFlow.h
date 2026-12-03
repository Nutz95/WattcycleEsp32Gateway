#pragma once

#include "Shelly/ShellyPlugLimits.h"

#include <cstdint>

namespace wattcycle::display {

/// House energy overview: Smart Meter grid, plugs, EF Stream, and residual Other.
struct P4HomeFlow {
  bool gridValid = false;
  bool gridLink = false;
  int gridW = 0;
  bool plugsActive = false;
  int plugsW = 0;
  int streamPlugsW = 0;
  /// Non-stream (grid) plug count — Stream-only setups must not light Grid plugs.
  uint8_t gridPlugCount = 0;
  uint8_t plugCount = 0;
  char plugNames[shelly::kMaxShellyPlugs][shelly::kShellyNameCapacity] = {};
  int plugWatts[shelly::kMaxShellyPlugs] = {};
  bool plugOnline[shelly::kMaxShellyPlugs] = {};
  bool plugStreamAc[shelly::kMaxShellyPlugs] = {};
  bool ac5000Link = false;
  bool ac5000Valid = false;
  bool ac5000Active = false;
  int ac5000W = 0;
  int ac5000Soc = 0;
  /// Signed Grid↔Stream edge: + Stream→Grid (inject), − Grid→Stream (UPS import).
  /// Derived as −batteryPowerW − AC_out (EcoFlow batt−AC), not Modbus UPS port.
  int streamEdgeW = 0;
  bool streamEdgeValid = false;
  /// True when streamEdgeW > 0 (arrow Stream → Grid).
  bool streamInjecting = false;
  bool otherActive = false;
  int otherW = 0;
};

}  // namespace wattcycle::display
