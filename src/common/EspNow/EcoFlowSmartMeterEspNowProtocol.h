#pragma once

#include <cstddef>
#include <cstdint>

/// Wire format for EcoFlow Smart Meter (ES81) BLE → Wattcycle ESP-NOW bridge.
namespace ecoflow_smartmeter_bridge {

#pragma pack(push, 1)
struct EspNowPacketV1 {
  uint32_t magic = 0;   // kMagic
  uint8_t version = 0;  // kVersion
  uint8_t flags = 0;    // ble / valid / bridge ESP
  int16_t gridPowerW = 0;  // +import / −export (device convention)
  uint32_t gridEnergyWh = 0;
  uint32_t seq = 0;
  uint32_t telemetryCount = 0;
  char lastError[24] = {};
  uint8_t cpu0Percent = 0;
  uint8_t cpu1Percent = 0;
  int16_t chipTempDc = 0;  // °C * 10
  uint16_t heapKb = 0;
  uint32_t uptimeSec = 0;
};
#pragma pack(pop)

static constexpr uint32_t kMagic = 0x4D534645u;  // 'EFSM' LE
static constexpr uint8_t kVersion = 1;
static constexpr size_t kPacketSize = sizeof(EspNowPacketV1);
static constexpr size_t kPmkBytes = 16;

static_assert(kPacketSize <= 147, "ESP-NOW encrypted payload must fit in one frame");

enum Flags : uint8_t {
  kFlagBleConnected = 1u << 0,
  kFlagTelemetryValid = 1u << 1,
  kFlagEncrypted = 1u << 4,
  kFlagBridgeEspValid = 1u << 5,
  kFlagEnergyValid = 1u << 6,
};

}  // namespace ecoflow_smartmeter_bridge
