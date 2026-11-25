#pragma once

#include <cstdint>

namespace wattcycle::ac5000 {

/// STREAM 5000 Series Local API holding addresses (decimal PDU form, function 03).
/// EcoFlow catalog values are sent as-is (e.g. 40519 = 0x9E47); do not subtract 40001.
constexpr uint16_t kSysConsumptionAddr = 40519;  // FLOAT, 2 regs
constexpr uint16_t kSysGridAddr = 40521;         // FLOAT, 2 regs
constexpr uint16_t kSysPvAddr = 40523;           // FLOAT, 2 regs
constexpr uint16_t kSysBatteryAddr = 40525;      // FLOAT, 2 regs (+ charge / − discharge)
constexpr uint16_t kSysSocAddr = 40527;          // UINT16, 1 reg
/// One contiguous read covering consumption..SOC.
constexpr uint16_t kSysBlockStart = kSysConsumptionAddr;
constexpr uint16_t kSysBlockCount = 9;
/// Control heartbeat (UINT16) — never written by this hub (read-only integration).
constexpr uint16_t kHeartbeatAddr = 40608;

constexpr uint8_t kDefaultUnitId = 1;
constexpr uint16_t kDefaultTcpPort = 502;

}  // namespace wattcycle::ac5000
