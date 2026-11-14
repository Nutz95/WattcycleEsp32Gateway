#pragma once

#include "Meter/Spp/SppRecycleKind.h"

#include <cstdint>

namespace xt369p::meter {

/// Pure escalate rule: hard reset after N consecutive connect failures.
class SppRecyclePolicy {
 public:
  static constexpr uint8_t kHardAfterFails = 3;

  /// `connectFailStreak` is consecutive failed connect cycles (not soft-begin outcomes).
  static SppRecycleKind kindForFailStreak(uint8_t connectFailStreak);
};

}  // namespace xt369p::meter
