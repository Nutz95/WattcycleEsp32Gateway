#include <unity.h>

extern "C" void setUp(void) {}
extern "C" void tearDown(void) {}

#include <cstring>

#include "Ac5000/Ac5000HoldingDecoder.h"
#include "Ac5000/Ac5000RegisterMap.h"
#include "Modbus/ModbusTcpFrames.h"
#include "Telemetry/Ac5000Telemetry.h"

using wattcycle::ac5000::decodeSysHoldingBlock;
using wattcycle::ac5000::kSysBlockCount;
using wattcycle::modbus::floatFromHoldingPair;
using wattcycle::modbus::parseReadHoldingResponse;
using wattcycle::modbus::responseFrameLength;
using wattcycle::modbus::writeReadHoldingRequest;
using wattcycle::telemetry::Ac5000Telemetry;

namespace {

void packFloat(uint16_t* outHigh, uint16_t* outLow, float value) {
  uint32_t bits = 0;
  static_assert(sizeof(float) == 4, "IEEE-754 float required");
  std::memcpy(&bits, &value, sizeof(bits));
  *outHigh = static_cast<uint16_t>((bits >> 16) & 0xffffu);
  *outLow = static_cast<uint16_t>(bits & 0xffffu);
}

}  // namespace

void test_write_read_holding_request_frame() {
  uint8_t frame[12] = {};
  TEST_ASSERT_EQUAL_UINT32(12u, writeReadHoldingRequest(frame, sizeof(frame), 0x0007, 1, 40519, 9));
  TEST_ASSERT_EQUAL_HEX8(0x00, frame[0]);
  TEST_ASSERT_EQUAL_HEX8(0x07, frame[1]);
  TEST_ASSERT_EQUAL_HEX8(0x00, frame[2]);
  TEST_ASSERT_EQUAL_HEX8(0x00, frame[3]);
  TEST_ASSERT_EQUAL_HEX8(0x00, frame[4]);
  TEST_ASSERT_EQUAL_HEX8(0x06, frame[5]);
  TEST_ASSERT_EQUAL_HEX8(0x01, frame[6]);
  TEST_ASSERT_EQUAL_HEX8(0x03, frame[7]);
  TEST_ASSERT_EQUAL_HEX8(0x9E, frame[8]);
  TEST_ASSERT_EQUAL_HEX8(0x47, frame[9]);
  TEST_ASSERT_EQUAL_HEX8(0x00, frame[10]);
  TEST_ASSERT_EQUAL_HEX8(0x09, frame[11]);
}

void test_parse_read_holding_response() {
  uint8_t frame[27] = {};
  frame[0] = 0x00;
  frame[1] = 0x07;
  frame[4] = 0x00;
  frame[5] = 0x15;  // unit+fc+byteCount+18
  frame[6] = 0x01;
  frame[7] = 0x03;
  frame[8] = 18;
  for (uint8_t i = 0; i < 9; ++i) {
    frame[9 + i * 2] = 0x00;
    frame[10 + i * 2] = static_cast<uint8_t>(i + 1);
  }
  TEST_ASSERT_EQUAL_UINT32(0u, responseFrameLength(frame, 5));
  TEST_ASSERT_EQUAL_UINT32(27u, responseFrameLength(frame, 6));
  uint16_t regs[9] = {};
  TEST_ASSERT_EQUAL_UINT32(9u, parseReadHoldingResponse(frame, sizeof(frame), 7, 1, regs, 9));
  TEST_ASSERT_EQUAL_UINT16(1, regs[0]);
  TEST_ASSERT_EQUAL_UINT16(9, regs[8]);
}

void test_float_high_word_first() {
  uint16_t hi = 0;
  uint16_t lo = 0;
  packFloat(&hi, &lo, -500.0f);
  TEST_ASSERT_FLOAT_WITHIN(0.01f, -500.0f, floatFromHoldingPair(hi, lo));
}

void test_decode_sys_holding_block() {
  uint16_t regs[kSysBlockCount] = {};
  packFloat(&regs[0], &regs[1], 1200.0f);   // consumption
  packFloat(&regs[2], &regs[3], 350.0f);    // grid
  packFloat(&regs[4], &regs[5], 800.0f);    // pv
  packFloat(&regs[6], &regs[7], -420.0f);   // battery discharge
  regs[8] = 67;
  Ac5000Telemetry out;
  TEST_ASSERT_TRUE(decodeSysHoldingBlock(regs, kSysBlockCount, out));
  TEST_ASSERT_TRUE(out.meterValid);
  TEST_ASSERT_EQUAL_INT16(1200, out.consumptionW);
  TEST_ASSERT_EQUAL_INT16(350, out.gridPowerW);
  TEST_ASSERT_EQUAL_INT16(800, out.pvPowerW);
  TEST_ASSERT_EQUAL_INT16(-420, out.batteryPowerW);
  TEST_ASSERT_EQUAL_UINT8(67, out.socPercent);
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_write_read_holding_request_frame);
  RUN_TEST(test_parse_read_holding_response);
  RUN_TEST(test_float_high_word_first);
  RUN_TEST(test_decode_sys_holding_block);
  return UNITY_END();
}
