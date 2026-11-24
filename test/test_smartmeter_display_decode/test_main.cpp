#include <unity.h>

#include "bridge_ecoflow_smartmeter/Protocol/SmartMeterDisplayPropertyDecoder.h"

#include <cstring>
#include <vector>

using ecoflow_smartmeter::models::SmartMeterTelemetry;
using ecoflow_smartmeter::protocol::SmartMeterDisplayPropertyDecoder;

namespace {

void appendVarint(std::vector<uint8_t>& out, uint64_t value) {
  while (value >= 0x80) {
    out.push_back(static_cast<uint8_t>((value & 0x7FU) | 0x80U));
    value >>= 7;
  }
  out.push_back(static_cast<uint8_t>(value));
}

void appendFloatField(std::vector<uint8_t>& out, uint32_t number, float value) {
  appendVarint(out, (static_cast<uint64_t>(number) << 3) | 5U);
  uint32_t bits = 0;
  std::memcpy(&bits, &value, sizeof(bits));
  out.push_back(static_cast<uint8_t>(bits & 0xFFU));
  out.push_back(static_cast<uint8_t>((bits >> 8) & 0xFFU));
  out.push_back(static_cast<uint8_t>((bits >> 16) & 0xFFU));
  out.push_back(static_cast<uint8_t>((bits >> 24) & 0xFFU));
}

void appendBytesField(std::vector<uint8_t>& out, uint32_t number, const std::vector<uint8_t>& bytes) {
  appendVarint(out, (static_cast<uint64_t>(number) << 3) | 2U);
  appendVarint(out, bytes.size());
  out.insert(out.end(), bytes.begin(), bytes.end());
}

}  // namespace

void setUp() {}
void tearDown() {}

void test_merge_pow_get_sys_grid() {
  std::vector<uint8_t> payload;
  appendFloatField(payload, SmartMeterDisplayPropertyDecoder::kPowGetSysGrid, -123.4f);

  SmartMeterDisplayPropertyDecoder decoder;
  SmartMeterTelemetry tele{};
  TEST_ASSERT_TRUE(decoder.merge(payload.data(), payload.size(), tele));
  TEST_ASSERT_TRUE(tele.powerValid);
  TEST_ASSERT_EQUAL_INT16(-123, tele.gridPowerW);
}

void test_grid_connection_power_overrides_sys_grid() {
  std::vector<uint8_t> payload;
  appendFloatField(payload, SmartMeterDisplayPropertyDecoder::kPowGetSysGrid, 10.0f);
  appendFloatField(payload, SmartMeterDisplayPropertyDecoder::kGridConnectionPower, 250.6f);

  SmartMeterDisplayPropertyDecoder decoder;
  SmartMeterTelemetry tele{};
  TEST_ASSERT_TRUE(decoder.merge(payload.data(), payload.size(), tele));
  TEST_ASSERT_EQUAL_INT16(251, tele.gridPowerW);
}

void test_zero_watts_is_valid() {
  std::vector<uint8_t> payload;
  appendFloatField(payload, SmartMeterDisplayPropertyDecoder::kPowGetSysGrid, 0.0f);

  SmartMeterDisplayPropertyDecoder decoder;
  SmartMeterTelemetry tele{};
  TEST_ASSERT_TRUE(decoder.merge(payload.data(), payload.size(), tele));
  TEST_ASSERT_TRUE(tele.powerValid);
  TEST_ASSERT_EQUAL_INT16(0, tele.gridPowerW);
}

void test_today_active_energy_nested() {
  std::vector<uint8_t> record;
  appendFloatField(record, SmartMeterDisplayPropertyDecoder::kRecordTodayActive, 1234.0f);

  std::vector<uint8_t> payload;
  appendFloatField(payload, SmartMeterDisplayPropertyDecoder::kPowGetSysGrid, 40.0f);
  appendBytesField(payload, SmartMeterDisplayPropertyDecoder::kGridConnectionDataRecord, record);

  SmartMeterDisplayPropertyDecoder decoder;
  SmartMeterTelemetry tele{};
  TEST_ASSERT_TRUE(decoder.merge(payload.data(), payload.size(), tele));
  TEST_ASSERT_EQUAL_INT16(40, tele.gridPowerW);
  TEST_ASSERT_TRUE(tele.energyValid);
  TEST_ASSERT_EQUAL_UINT32(1234u, tele.gridEnergyWh);
}

void test_unrelated_fields_keep_prior() {
  SmartMeterDisplayPropertyDecoder decoder;
  SmartMeterTelemetry tele{};

  std::vector<uint8_t> first;
  appendFloatField(first, SmartMeterDisplayPropertyDecoder::kPowGetSysGrid, 88.0f);
  TEST_ASSERT_TRUE(decoder.merge(first.data(), first.size(), tele));

  std::vector<uint8_t> second;
  appendFloatField(second, 42, 1.0f);  // unknown
  TEST_ASSERT_FALSE(decoder.merge(second.data(), second.size(), tele));
  TEST_ASSERT_EQUAL_INT16(88, tele.gridPowerW);
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_merge_pow_get_sys_grid);
  RUN_TEST(test_grid_connection_power_overrides_sys_grid);
  RUN_TEST(test_zero_watts_is_valid);
  RUN_TEST(test_today_active_energy_nested);
  RUN_TEST(test_unrelated_fields_keep_prior);
  return UNITY_END();
}
