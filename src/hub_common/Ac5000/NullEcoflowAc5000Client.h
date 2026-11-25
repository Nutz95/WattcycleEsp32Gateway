#pragma once

#include "Ac5000/IEcoflowAc5000Client.h"

namespace wattcycle::ac5000 {

/// No-op AC5000 client used when Modbus host is unset.
class NullEcoflowAc5000Client : public IEcoflowAc5000Client {
 public:
  bool poll(telemetry::Ac5000Telemetry& out) override;
};

}  // namespace wattcycle::ac5000
