#include "EcoflowAc5000ModbusClient.h"

#include "Ac5000/Ac5000HoldingDecoder.h"
#include "Ac5000/Ac5000RegisterMap.h"
#include "Modbus/ModbusTcpFrames.h"
#include "Util/SafeCopy.h"

#include <Arduino.h>

#include <cstring>

namespace wattcycle::panel {
namespace {

constexpr uint32_t kConnectTimeoutMs = 400;
constexpr uint32_t kReadTimeoutMs = 400;

}  // namespace

EcoflowAc5000ModbusClient::EcoflowAc5000ModbusClient(const char* host, uint16_t port, uint8_t unitId)
    : host_(host != nullptr ? host : ""), port_(port), unitId_(unitId) {}

bool EcoflowAc5000ModbusClient::readSysBlock(uint16_t* registers, size_t capacity, char* error,
                                             size_t errorCapacity) {
  if (registers == nullptr || capacity < ac5000::kSysBlockCount || host_ == nullptr ||
      host_[0] == '\0') {
    wattcycle::util::copyCString(error, errorCapacity, "no host");
    return false;
  }

  client_.stop();
  client_.setTimeout(kReadTimeoutMs);
  if (!client_.connect(host_, port_, kConnectTimeoutMs)) {
    wattcycle::util::copyCString(error, errorCapacity, "connect fail");
    return false;
  }

  uint8_t request[12];
  const uint16_t tid = nextTransactionId_++;
  if (nextTransactionId_ == 0) {
    nextTransactionId_ = 1;
  }
  const size_t reqLen = modbus::writeReadHoldingRequest(request, sizeof(request), tid, unitId_,
                                                        ac5000::kSysBlockStart, ac5000::kSysBlockCount);
  if (reqLen == 0 || client_.write(request, reqLen) != reqLen) {
    wattcycle::util::copyCString(error, errorCapacity, "write fail");
    client_.stop();
    return false;
  }

  // MBAP(6) + unit + fc + byteCount + 9*2 regs = 27 bytes (may arrive fragmented).
  uint8_t response[48];
  size_t got = 0;
  size_t need = 6;
  const uint32_t deadline = millis() + kReadTimeoutMs;
  while (got < need && static_cast<int32_t>(deadline - millis()) > 0) {
    const int avail = client_.available();
    if (avail <= 0) {
      delay(5);
      continue;
    }
    const size_t room = sizeof(response) - got;
    const int n = client_.read(response + got, room > static_cast<size_t>(avail)
                                                   ? static_cast<size_t>(avail)
                                                   : room);
    if (n <= 0) {
      break;
    }
    got += static_cast<size_t>(n);
    if (got >= 6u) {
      const size_t framed = modbus::responseFrameLength(response, got);
      if (framed == 0 || framed > sizeof(response)) {
        wattcycle::util::copyCString(error, errorCapacity, "bad length");
        client_.stop();
        return false;
      }
      need = framed;
    }
  }
  client_.stop();

  if (got >= 8u && (response[7] & 0x80u) != 0) {
    wattcycle::util::copyCString(error, errorCapacity, "modbus exception");
    return false;
  }

  const size_t count =
      modbus::parseReadHoldingResponse(response, got, tid, unitId_, registers, capacity);
  if (count < ac5000::kSysBlockCount) {
    wattcycle::util::copyCString(error, errorCapacity, "bad response");
    return false;
  }
  if (error != nullptr && errorCapacity > 0) {
    error[0] = '\0';
  }
  return true;
}

bool EcoflowAc5000ModbusClient::poll(telemetry::Ac5000Telemetry& out) {
  uint16_t registers[ac5000::kSysBlockCount] = {};
  char error[48] = {};
  if (!readSysBlock(registers, ac5000::kSysBlockCount, error, sizeof(error))) {
    out.linkFresh = false;
    out.meterValid = false;
    wattcycle::util::copyCString(out.lastError, sizeof(out.lastError), error);
    return false;
  }
  if (!ac5000::decodeSysHoldingBlock(registers, ac5000::kSysBlockCount, out)) {
    out.linkFresh = false;
    out.meterValid = false;
    wattcycle::util::copyCString(out.lastError, sizeof(out.lastError), "decode fail");
    return false;
  }
  out.linkFresh = true;
  out.receivedAtMs = millis();
  out.lastError[0] = '\0';
  return true;
}

}  // namespace wattcycle::panel
