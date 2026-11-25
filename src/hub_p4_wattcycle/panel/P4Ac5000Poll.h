#pragma once

#include "Ac5000/IEcoflowAc5000Client.h"
#include "Telemetry/ITelemetryStore.h"

#include <cstdint>

namespace wattcycle::panel {

/// Periodic AC5000 Modbus poll into the hub telemetry store.
class P4Ac5000Poll {
 public:
  P4Ac5000Poll(ac5000::IEcoflowAc5000Client& client, telemetry::ITelemetryStore& store);

  /// Returns true when the store snapshot changed.
  bool loop(uint32_t nowMs);
  /// True once after a poll changed the store snapshot.
  bool consumeDirty();

 private:
  ac5000::IEcoflowAc5000Client& client_;
  telemetry::ITelemetryStore& store_;
  uint32_t nextMs_ = 0;
  uint32_t failBackoffMs_ = 10000;
  bool dirty_ = false;
};

}  // namespace wattcycle::panel
