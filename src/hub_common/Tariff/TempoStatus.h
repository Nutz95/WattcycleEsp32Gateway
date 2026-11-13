#pragma once

#include "Tariff/TempoColor.h"

#include <cstdint>

namespace wattcycle::tariff {

/// Hub-facing Tempo snapshot for HTTP and the panel chip.
struct TempoStatus {
  TempoColor today = TempoColor::Unknown;
  TempoColor tomorrow = TempoColor::Unknown;
  char todayDate[11] = {};
  char tomorrowDate[11] = {};
  int remainingBlue = -1;
  int remainingWhite = -1;
  int remainingRed = -1;
  char source[24] = {};
  uint32_t fetchedAtEpoch = 0;
  bool ready = false;
};

}  // namespace wattcycle::tariff
