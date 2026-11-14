#pragma once

#include "Tariff/TempoDayStore.h"

namespace wattcycle::tariff {

/// Parse calendrier-tempo.fr `/api/predictions` (future / unconfirmed = predicted).
class CalendrierPredictionsParser {
 public:
  /// Walk `predictions[]`. Confirmed rows store as official; others as predicted.
  static bool parse(const char* json, TempoDayStore& store);
};

}  // namespace wattcycle::tariff
