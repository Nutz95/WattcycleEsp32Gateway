#pragma once

namespace wattcycle::home {

/// UPS AC-out for Home Stream↔Grid edge: Modbus consumption when ≥0, else stream plugs sum.
inline int resolveStreamAcOutW(int consumptionW, int streamPlugsW) {
  if (consumptionW >= 0) {
    return consumptionW;
  }
  return streamPlugsW > 0 ? streamPlugsW : 0;
}

/// Signed Stream↔Grid edge from UPS balance (EcoFlow batt − AC).
/// batteryPowerW: +charge / −discharge. acOutW: UPS AC load (≥0).
/// Return: + = Stream→Grid (injection), − = Grid→Stream (UPS import).
inline int streamGridEdgeW(int batteryPowerW, int acOutW) {
  const int ac = acOutW > 0 ? acOutW : 0;
  return -batteryPowerW - ac;
}

}  // namespace wattcycle::home
