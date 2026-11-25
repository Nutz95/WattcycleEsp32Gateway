#include "Solar/SolarDayTracker.h"

namespace wattcycle::solar {

SolarDayTracker::SolarDayTracker(ISolarDayPersist* persist) : persist_(persist) {}

void SolarDayTracker::begin() {
  if (persist_ == nullptr) {
    return;
  }
  uint32_t day = 0;
  float baselineWh = 0.0f;
  float baselineAh = 0.0f;
  if (!persist_->load(day, baselineWh, baselineAh)) {
    return;
  }
  dayYyyymmdd_ = day;
  baselineWh_ = baselineWh;
  baselineAh_ = baselineAh;
  hasBaseline_ = true;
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
  const std::tm* utc = std::gmtime(&epochUtc);
  if (utc == nullptr) {
    return 0;
  }
  return static_cast<uint32_t>((utc->tm_year + 1900) * 10000 + (utc->tm_mon + 1) * 100 +
                               utc->tm_mday);
}

bool SolarDayTracker::persistBaseline() {
  if (persist_ == nullptr || dayYyyymmdd_ == 0 || !hasBaseline_) {
    return false;
  }
  return persist_->save(dayYyyymmdd_, baselineWh_, baselineAh_);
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
  dayYyyymmdd_ = today;
  baselineWh_ = energyWh;
  baselineAh_ = capacityAh;
  hasBaseline_ = true;
  energyWhToday_ = 0.0f;
  capacityAhToday_ = 0.0f;
  persistBaseline();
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
    persistBaseline();
  }
  if (energyWh < baselineWh_) {
    baselineWh_ = energyWh;
    persistBaseline();
  }
  if (capacityAh < baselineAh_) {
    baselineAh_ = capacityAh;
    persistBaseline();
  }
  energyWhToday_ = energyWh - baselineWh_;
  capacityAhToday_ = capacityAh - baselineAh_;
  if (energyWhToday_ < 0.0f) {
    energyWhToday_ = 0.0f;
  }
  if (capacityAhToday_ < 0.0f) {
    capacityAhToday_ = 0.0f;
  }
  sample.energyWhToday = energyWhToday_;
  sample.capacityAhToday = capacityAhToday_;
  return sample;
}

}  // namespace wattcycle::solar
