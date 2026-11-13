#pragma once

#include <cstdint>

namespace wattcycle::tariff {

/// RTE / EDF Tempo day color. Unknown until the day is published.
enum class TempoColor : uint8_t {
  Unknown = 0,
  Blue = 1,
  White = 2,
  Red = 3,
};

}  // namespace wattcycle::tariff
