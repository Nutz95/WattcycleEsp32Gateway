#include "P4SolarDayEnrich.h"

#include <ctime>

namespace wattcycle::panel {
namespace {

constexpr std::time_t kMinPlausibleEpoch = 1704067200;  // 2024-01-01 UTC

}  // namespace

bool enrichSolarDayOnStore(telemetry::ITelemetryStore& store, solar::SolarDayTracker& tracker) {
  // Prefer the UI-loop NTP flag (NtpClock) over a bare epoch floor so a wrong
  // wall clock before SNTP cannot roll the soft day into the wrong UTC date.
  if (!store.status().ntpSynced) {
    return false;
  }
  const std::time_t epochUtc = std::time(nullptr);
  if (epochUtc < kMinPlausibleEpoch) {
    return false;
  }
  auto solar = store.solar();
  if (!solar.meterValid) {
    return false;
  }
  const auto sample = tracker.onSample(epochUtc, solar.energyWh, solar.capacityAh);
  if (solar.energyWhToday == sample.energyWhToday &&
      solar.capacityAhToday == sample.capacityAhToday) {
    return false;
  }
  solar.energyWhToday = sample.energyWhToday;
  solar.capacityAhToday = sample.capacityAhToday;
  store.updateSolar(solar);
  return true;
}

}  // namespace wattcycle::panel
