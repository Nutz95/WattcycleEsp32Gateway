#pragma once

#include <cstddef>
#include <cstdint>

namespace wattcycle::modbus {

/// Build a Modbus TCP Read Holding Registers (0x03) request. Returns bytes written (12) or 0.
size_t writeReadHoldingRequest(uint8_t* out, size_t capacity, uint16_t transactionId, uint8_t unitId,
                               uint16_t startAddress, uint16_t quantity);

/// Full TCP frame length from MBAP length field once at least 6 header bytes are present.
size_t responseFrameLength(const uint8_t* frame, size_t length);

/// Parse a Read Holding Registers response into `registers` (big-endian words).
/// Returns register count written, or 0 on framing/function error.
size_t parseReadHoldingResponse(const uint8_t* frame, size_t length, uint16_t expectTransactionId,
                                uint8_t expectUnitId, uint16_t* registers, size_t maxRegisters);

/// IEEE-754 float from two Modbus registers (high word first, big-endian bytes in each word).
float floatFromHoldingPair(uint16_t highWord, uint16_t lowWord);

}  // namespace wattcycle::modbus
