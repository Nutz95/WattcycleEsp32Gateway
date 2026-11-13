#pragma once

#include "Tariff/CalendrierRemaining.h"
#include "Tariff/TariffCatalogRates.h"
#include "Tariff/TempoColor.h"

#include <cstddef>

namespace wattcycle::tariff {

/// Parse calendrier-tempo.fr /api/today|tomorrow (+ embedded tarifs).
class CalendrierTempoParser {
 public:
  /// Read status/date/couleur/code. False when JSON is not a usable day payload.
  static bool parseDay(const char* json, TempoColor& color, char* dateOut, size_t dateCapacity);
  /// Fill Tempo kWh rates (+ optional fee left untouched) from nested `tarifs`.
  static bool parseTarifs(const char* json, TariffCatalogRates& rates);
  /// Parse `/api/remaining` color counters (French or English keys).
  static bool parseRemaining(const char* json, CalendrierRemaining& out);
};

}  // namespace wattcycle::tariff
