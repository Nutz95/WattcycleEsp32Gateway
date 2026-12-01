#pragma once

namespace wattcycle::display {

/// EF Stream (AC5000) detail page — Modbus TCP snapshot + AC-out plug sum.
struct P4Ac5000Fields {
  bool linkUp = false;
  bool valid = false;
  int soc = 0;
  int batteryW = 0;
  int gridW = 0;
  int pvW = 0;
  int consumptionW = 0;
  int streamPlugsW = 0;
  char lastError[48] = {};
};

}  // namespace wattcycle::display
