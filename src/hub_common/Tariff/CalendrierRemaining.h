#pragma once

namespace wattcycle::tariff {

/// Remaining Tempo days by color (-1 when a field is missing).
struct CalendrierRemaining {
  int blue = -1;
  int white = -1;
  int red = -1;
};

}  // namespace wattcycle::tariff
