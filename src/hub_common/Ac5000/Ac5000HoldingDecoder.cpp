#include "Ac5000/Ac5000HoldingDecoder.h"

#include "Ac5000/Ac5000RegisterMap.h"
#include "Modbus/ModbusTcpFrames.h"

#include <cmath>
#include <cstring>

namespace wattcycle::ac5000 {
namespace {

int16_t clampWatts(float value) {
  if (!std::isfinite(value)) {
    return 0;
  }
  if (value > 32767.0f) {
    return 32767;
  }
  if (value < -32768.0f) {
    return -32768;
  }
  return static_cast<int16_t>(std::lround(value));
}

}  // namespace

bool decodeSysHoldingBlock(const uint16_t* registers, size_t count,
                           wattcycle::telemetry::Ac5000Telemetry& out) {
  if (registers == nullptr || count < kSysBlockCount) {
    return false;
  }
  wattcycle::telemetry::Ac5000Telemetry next = out;
  next.consumptionW = clampWatts(modbus::floatFromHoldingPair(registers[0], registers[1]));
  next.gridPowerW = clampWatts(modbus::floatFromHoldingPair(registers[2], registers[3]));
  next.pvPowerW = clampWatts(modbus::floatFromHoldingPair(registers[4], registers[5]));
  next.batteryPowerW = clampWatts(modbus::floatFromHoldingPair(registers[6], registers[7]));
  const uint16_t soc = registers[8];
  next.socPercent = soc > 100u ? 100u : static_cast<uint8_t>(soc);
  next.meterValid = true;
  next.lastError[0] = '\0';
  out = next;
  return true;
}

}  // namespace wattcycle::ac5000
