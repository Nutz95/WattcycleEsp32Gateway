#pragma once

#include "Telemetry/Ac5000Telemetry.h"

namespace wattcycle::ac5000 {

/// Read-only STREAM AC 5000 / STREAM 5000 Series snapshot (Modbus TCP). No control writes.
class IEcoflowAc5000Client {
 public:
  virtual ~IEcoflowAc5000Client() = default;

  /// Refresh `out` from the device. True when meterValid after this poll.
  virtual bool poll(telemetry::Ac5000Telemetry& out) = 0;
};

}  // namespace wattcycle::ac5000
