#include "P4Ac5000Poll.h"

namespace wattcycle::panel {
namespace {

constexpr uint32_t kPollOkMs = 5000;
constexpr uint32_t kPollFailMinMs = 10000;
constexpr uint32_t kPollFailMaxMs = 60000;

}  // namespace

P4Ac5000Poll::P4Ac5000Poll(ac5000::IEcoflowAc5000Client& client, telemetry::ITelemetryStore& store)
    : client_(client), store_(store) {}

bool P4Ac5000Poll::loop(uint32_t nowMs) {
  if (nextMs_ != 0 && static_cast<int32_t>(nowMs - nextMs_) < 0) {
    return false;
  }

  telemetry::Ac5000Telemetry snap = store_.ac5000();
  const bool beforeFresh = snap.linkFresh;
  const int16_t beforeW = snap.batteryPowerW;
  const uint8_t beforeSoc = snap.socPercent;
  const bool ok = client_.poll(snap);
  store_.updateAc5000(snap);
  if (ok) {
    failBackoffMs_ = kPollFailMinMs;
    nextMs_ = nowMs + kPollOkMs;
  } else {
    nextMs_ = nowMs + failBackoffMs_;
    if (failBackoffMs_ < kPollFailMaxMs) {
      const uint32_t next = failBackoffMs_ * 2u;
      failBackoffMs_ = next > kPollFailMaxMs ? kPollFailMaxMs : next;
    }
  }
  const bool changed =
      beforeFresh != snap.linkFresh || beforeW != snap.batteryPowerW || beforeSoc != snap.socPercent;
  if (changed) {
    dirty_ = true;
  }
  return changed;
}

bool P4Ac5000Poll::consumeDirty() {
  const bool was = dirty_;
  dirty_ = false;
  return was;
}

}  // namespace wattcycle::panel
