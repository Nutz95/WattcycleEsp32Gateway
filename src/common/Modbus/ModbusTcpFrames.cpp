#include "Modbus/ModbusTcpFrames.h"

#include <cstring>

namespace wattcycle::modbus {
namespace {

void writeU16Be(uint8_t* out, uint16_t value) {
  out[0] = static_cast<uint8_t>((value >> 8) & 0xffu);
  out[1] = static_cast<uint8_t>(value & 0xffu);
}

uint16_t readU16Be(const uint8_t* in) {
  return static_cast<uint16_t>((static_cast<uint16_t>(in[0]) << 8) | in[1]);
}

}  // namespace

size_t writeReadHoldingRequest(uint8_t* out, size_t capacity, uint16_t transactionId, uint8_t unitId,
                               uint16_t startAddress, uint16_t quantity) {
  if (out == nullptr || capacity < 12u || quantity == 0u || quantity > 125u) {
    return 0;
  }
  writeU16Be(out + 0, transactionId);
  writeU16Be(out + 2, 0);  // protocol id
  writeU16Be(out + 4, 6);  // remaining length
  out[6] = unitId;
  out[7] = 0x03;
  writeU16Be(out + 8, startAddress);
  writeU16Be(out + 10, quantity);
  return 12;
}

size_t responseFrameLength(const uint8_t* frame, size_t length) {
  if (frame == nullptr || length < 6u) {
    return 0;
  }
  const uint16_t pduLen = readU16Be(frame + 4);
  if (pduLen == 0u || pduLen > 260u) {
    return 0;
  }
  return 6u + static_cast<size_t>(pduLen);
}

size_t parseReadHoldingResponse(const uint8_t* frame, size_t length, uint16_t expectTransactionId,
                                uint8_t expectUnitId, uint16_t* registers, size_t maxRegisters) {
  if (frame == nullptr || registers == nullptr || length < 9u || maxRegisters == 0u) {
    return 0;
  }
  if (readU16Be(frame + 0) != expectTransactionId) {
    return 0;
  }
  if (readU16Be(frame + 2) != 0) {
    return 0;
  }
  const uint16_t pduLen = readU16Be(frame + 4);
  if (pduLen < 3u || static_cast<size_t>(6u + pduLen) > length) {
    return 0;
  }
  if (frame[6] != expectUnitId) {
    return 0;
  }
  if (frame[7] != 0x03) {
    return 0;
  }
  const uint8_t byteCount = frame[8];
  if ((byteCount % 2u) != 0u || static_cast<size_t>(9u + byteCount) > length) {
    return 0;
  }
  const size_t count = byteCount / 2u;
  if (count > maxRegisters) {
    return 0;
  }
  for (size_t i = 0; i < count; ++i) {
    registers[i] = readU16Be(frame + 9u + (i * 2u));
  }
  return count;
}

float floatFromHoldingPair(uint16_t highWord, uint16_t lowWord) {
  const uint32_t bits = (static_cast<uint32_t>(highWord) << 16) | lowWord;
  float value = 0.0f;
  static_assert(sizeof(float) == 4, "IEEE-754 float required");
  std::memcpy(&value, &bits, sizeof(value));
  return value;
}

}  // namespace wattcycle::modbus
