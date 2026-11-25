#include <unity.h>

extern "C" void setUp(void) {}
extern "C" void tearDown(void) {}

#include <cstring>

#include "Telemetry/BinaryTelemetryCodec.h"
#include "Telemetry/InMemoryTelemetryStore.h"

using wattcycle::telemetry::BinaryTelemetryCodec;
using wattcycle::telemetry::InMemoryTelemetryStore;

void test_encode_magic_and_soc() {
  InMemoryTelemetryStore store;
  wattcycle::bms::BatteryTelemetry battery;
  battery.valid = true;
  battery.stateOfChargePercent = 88;
  battery.moduleVoltage = 51.2f;
  battery.currentAmps = -5.5f;
  battery.cellCount = 1;
  battery.cellVoltages[0] = 3.2f;
  battery.temperatureCount = 2;
  store.updateBattery(battery);
  store.setWifiState(true, "10.0.0.8");
  store.setBleState(true, "AA:BB:CC:DD:EE:FF", "");

  uint8_t buffer[BinaryTelemetryCodec::kMaxEncodedBytes];
  const size_t written = BinaryTelemetryCodec::encode(store, buffer, sizeof(buffer));
  TEST_ASSERT_TRUE(written > 32);
  TEST_ASSERT_TRUE(written <= sizeof(buffer));
  TEST_ASSERT_EQUAL_HEX8(0x57, buffer[0]);  // W
  TEST_ASSERT_EQUAL_HEX8(0x54, buffer[1]);  // T
  TEST_ASSERT_EQUAL_HEX8(0x47, buffer[2]);  // G
  TEST_ASSERT_EQUAL_HEX8(0x4D, buffer[3]);  // M
  TEST_ASSERT_EQUAL_UINT8(BinaryTelemetryCodec::kVersion, buffer[4]);
  TEST_ASSERT_EQUAL_UINT8(88, buffer[6]);
}

void test_encode_includes_ac5000_trailer() {
  InMemoryTelemetryStore store;
  wattcycle::telemetry::Ac5000Telemetry ac;
  ac.linkFresh = true;
  ac.meterValid = true;
  ac.socPercent = 41;
  ac.batteryPowerW = -250;
  ac.gridPowerW = 10;
  ac.pvPowerW = 20;
  ac.consumptionW = 30;
  store.updateAc5000(ac);

  uint8_t buffer[BinaryTelemetryCodec::kMaxEncodedBytes];
  const size_t written = BinaryTelemetryCodec::encode(store, buffer, sizeof(buffer));
  TEST_ASSERT_TRUE(written >= 34u);
  // Trailing 8 bytes are soft solar-day totals; AC5000 is the 26 bytes before that.
  const size_t base = written - 8u - 26u;
  TEST_ASSERT_EQUAL_UINT8(0x03, buffer[base]);
  TEST_ASSERT_EQUAL_UINT8(41, buffer[base + 1]);
  TEST_ASSERT_EQUAL_INT16(-250, static_cast<int16_t>(buffer[base + 2] | (buffer[base + 3] << 8)));
}

void test_encode_includes_solar_day_trailer() {
  InMemoryTelemetryStore store;
  wattcycle::telemetry::SolarBridgeTelemetry solar;
  solar.meterValid = true;
  solar.energyWhToday = 1.25f;
  solar.capacityAhToday = 0.04f;
  store.updateSolar(solar);

  uint8_t buffer[BinaryTelemetryCodec::kMaxEncodedBytes];
  const size_t written = BinaryTelemetryCodec::encode(store, buffer, sizeof(buffer));
  TEST_ASSERT_TRUE(written >= 8u);
  const size_t base = written - 8u;
  const uint32_t whMilli =
      static_cast<uint32_t>(buffer[base] | (buffer[base + 1] << 8) | (buffer[base + 2] << 16) |
                            (buffer[base + 3] << 24));
  const uint32_t ahMilli =
      static_cast<uint32_t>(buffer[base + 4] | (buffer[base + 5] << 8) | (buffer[base + 6] << 16) |
                            (buffer[base + 7] << 24));
  TEST_ASSERT_EQUAL_UINT32(1250u, whMilli);
  TEST_ASSERT_EQUAL_UINT32(40u, ahMilli);
}

void test_encode_skips_partial_ac5000_solar_trailer() {
  InMemoryTelemetryStore store;
  wattcycle::telemetry::Ac5000Telemetry ac;
  ac.linkFresh = true;
  ac.meterValid = true;
  ac.socPercent = 50;
  store.updateAc5000(ac);
  wattcycle::telemetry::SolarBridgeTelemetry solar;
  solar.energyWhToday = 9.0f;
  solar.capacityAhToday = 1.0f;
  store.updateSolar(solar);

  uint8_t full[BinaryTelemetryCodec::kMaxEncodedBytes];
  const size_t fullLen = BinaryTelemetryCodec::encode(store, full, sizeof(full));
  TEST_ASSERT_TRUE(fullLen > 34u);

  // Capacity that can fit only the 8-byte solar block would previously mis-frame it as AC5000.
  uint8_t tight[BinaryTelemetryCodec::kMaxEncodedBytes];
  const size_t tightCap = fullLen - 34u + 8u;
  const size_t tightLen = BinaryTelemetryCodec::encode(store, tight, tightCap);
  TEST_ASSERT_EQUAL_UINT32(fullLen - 34u, tightLen);
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_encode_magic_and_soc);
  RUN_TEST(test_encode_includes_ac5000_trailer);
  RUN_TEST(test_encode_includes_solar_day_trailer);
  RUN_TEST(test_encode_skips_partial_ac5000_solar_trailer);
  return UNITY_END();
}
