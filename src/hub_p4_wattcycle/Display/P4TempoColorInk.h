#pragma once

#include "Tariff/TempoColor.h"

#include <cstdint>

namespace wattcycle::display {

/// RGB888 ink for a Tempo LED / chip.
uint32_t p4TempoColorInk(tariff::TempoColor color);
/// Short French label for overview text.
const char* p4TempoShortFr(tariff::TempoColor color);

}  // namespace wattcycle::display
