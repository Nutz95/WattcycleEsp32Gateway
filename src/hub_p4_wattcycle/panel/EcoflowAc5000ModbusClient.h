#pragma once

#include "Ac5000/IEcoflowAc5000Client.h"

#include <WiFiClient.h>

#include <cstddef>
#include <cstdint>

namespace wattcycle::panel {

/// Modbus TCP holding-register reader for STREAM AC 5000 (composition root / P4 only).
class EcoflowAc5000ModbusClient : public ac5000::IEcoflowAc5000Client {
 public:
  EcoflowAc5000ModbusClient(const char* host, uint16_t port, uint8_t unitId);

  bool poll(telemetry::Ac5000Telemetry& out) override;

 private:
  bool readSysBlock(uint16_t* registers, size_t capacity, char* error, size_t errorCapacity);

  const char* host_;
  uint16_t port_;
  uint8_t unitId_;
  uint16_t nextTransactionId_ = 1;
  WiFiClient client_;
};

}  // namespace wattcycle::panel
