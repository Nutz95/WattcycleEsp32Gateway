#pragma once

#include "Tariff/TempoColor.h"

namespace wattcycle::display {

/// Overview Tempo chip payload (today + tomorrow).
struct P4TempoFields {
  tariff::TempoColor today = tariff::TempoColor::Unknown;
  tariff::TempoColor tomorrow = tariff::TempoColor::Unknown;
  bool ready = false;
};

}  // namespace wattcycle::display
