#include "Solar/SolarDayTracker.h"

#include "Time/GmTimeUtc.h"

namespace wattcycle::solar {
namespace {
/// Persist last-seen at most once per minute (SD wear); baselines always force-save.
constexpr std::time_t kPersistLastMinIntervalSec = 60;
constexpr float kMinWhDrop = 1.0f;
constexpr float kMinAhDrop = 0.01f;
}  // namespace

SolarDayTracker::SolarDayTracker(ISolarDayPersist* persist) : persist_(persist) {}

void SolarDayTracker::begin() {
  if (persist_ == nullptr) {
    return;
  }
  uint32_t day = 0;
  float baselineWh = 0.0f;
  float baselineAh = 0.0f;
  float lastWh = 0.0f;
  float lastAh = 0.0f;
  if (!persist_->load(day, baselineWh, baselineAh, lastWh, lastAh)) {
    return;
  }
  dayYyyymmdd_ = day;
  baselineWh_ = baselineWh;
  baselineAh_ = baselineAh;
  lastWh_ = lastWh;
  lastAh_ = lastAh;
  hasBaseline_ = true;
  hasLast_ = true;
}

float SolarDayTracker::energyWhToday() const {
  return energyWhToday_;
}

float SolarDayTracker::capacityAhToday() const {
  return capacityAhToday_;
}

uint32_t SolarDayTracker::dayKey(std::time_t epochUtc) const {
  if (epochUtc <= 0) {
    return 0;
  }
  // Thread-safe UTC day key: SolarDayTracker runs on the radio task while the UI
  // loop also formats dates — std::gmtime's static buffer races across cores.
  std::tm utc = {};
  if (!time_sync::gmTimeUtc(epochUtc, utc)) {
    return 0;
  }
  return static_cast<uint32_t>((utc.tm_year + 1900) * 10000 + (utc.tm_mon + 1) * 100 +
                               utc.tm_mday);
}

bool SolarDayTracker::persistState(bool /*force*/) {
  if (persist_ == nullptr || dayYyyymmdd_ == 0 || !hasBaseline_) {
    return false;
  }
  return persist_->save(dayYyyymmdd_, baselineWh_, baselineAh_,
                        hasLast_ ? lastWh_ : baselineWh_, hasLast_ ? lastAh_ : baselineAh_);
}

void SolarDayTracker::rollDayIfNeeded(std::time_t epochUtc, float energyWh, float capacityAh) {
  const uint32_t today = dayKey(epochUtc);
  if (today == 0) {
    return;
  }
  if (dayYyyymmdd_ == 0) {
    dayYyyymmdd_ = today;
    return;
  }
  if (today == dayYyyymmdd_) {
    return;
  }
  // New UTC day: prefer last-seen from the previous day so a mid-day reboot after
  // midnight still attributes overnight+morning production to "today".
  dayYyyymmdd_ = today;
  if (hasLast_) {
    baselineWh_ = lastWh_;
    baselineAh_ = lastAh_;
  } else {
    baselineWh_ = energyWh;
    baselineAh_ = capacityAh;
  }
  hasBaseline_ = true;
  energyWhToday_ = 0.0f;
  capacityAhToday_ = 0.0f;
  persistState(true);
  lastPersistEpoch_ = epochUtc;
}

SolarDaySample SolarDayTracker::onSample(std::time_t epochUtc, float energyWh, float capacityAh) {
  SolarDaySample sample;
  if (epochUtc <= 0) {
    sample.energyWhToday = energyWhToday_;
    sample.capacityAhToday = capacityAhToday_;
    return sample;
  }
  rollDayIfNeeded(epochUtc, energyWh, capacityAh);
  if (!hasBaseline_) {
    baselineWh_ = energyWh;
    baselineAh_ = capacityAh;
    hasBaseline_ = true;
    if (dayYyyymmdd_ == 0) {
      dayYyyymmdd_ = dayKey(epochUtc);
    }
    persistState(true);
    lastPersistEpoch_ = epochUtc;
  }
  // Ignore tiny meter jitter — only treat a real counter reset as a re-baseline.
  if (energyWh + kMinWhDrop < baselineWh_) {
    baselineWh_ = energyWh;
    persistState(true);
    lastPersistEpoch_ = epochUtc;
  }
  if (capacityAh + kMinAhDrop < baselineAh_) {
    baselineAh_ = capacityAh;
    persistState(true);
    lastPersistEpoch_ = epochUtc;
  }
  lastWh_ = energyWh;
  lastAh_ = capacityAh;
  hasLast_ = true;
  energyWhToday_ = energyWh - baselineWh_;
  capacityAhToday_ = capacityAh - baselineAh_;
  if (energyWhToday_ < 0.0f) {
    energyWhToday_ = 0.0f;
  }
  if (capacityAhToday_ < 0.0f) {
    capacityAhToday_ = 0.0f;
  }
  if (lastPersistEpoch_ == 0 ||
      (epochUtc >= lastPersistEpoch_ &&
       (epochUtc - lastPersistEpoch_) >= kPersistLastMinIntervalSec)) {
    persistState(false);
    lastPersistEpoch_ = epochUtc;
  }
  sample.energyWhToday = energyWhToday_;
  sample.capacityAhToday = capacityAhToday_;
  return sample;
}

}  // namespace wattcycle::solar
