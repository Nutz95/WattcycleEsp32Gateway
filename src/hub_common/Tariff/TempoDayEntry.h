#pragma once

#include "Tariff/TempoColor.h"

namespace wattcycle::tariff {

/// One calendar day color (official or provider prediction).
struct TempoDayEntry {
  int yyyymmdd = 0;
  TempoColor color = TempoColor::Unknown;
  bool predicted = false;
};

}  // namespace wattcycle::tariff
