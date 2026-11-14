#include "Meter/Spp/SppRecyclePolicy.h"

namespace xt369p::meter {

SppRecycleKind SppRecyclePolicy::kindForFailStreak(uint8_t connectFailStreak) {
  if (connectFailStreak >= kHardAfterFails) {
    return SppRecycleKind::Hard;
  }
  return SppRecycleKind::Soft;
}

}  // namespace xt369p::meter
