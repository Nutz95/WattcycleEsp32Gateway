#pragma once

#include "Tariff/TempoDayStore.h"

namespace wattcycle::tariff {

/// Parse calendrier-tempo.fr `/api/history` into a day store.
class CalendrierHistoryParser {
 public:
  /// Walk `history[]` objects (`date` + `couleur_reelle`). True when ≥1 day stored.
  static bool parse(const char* json, TempoDayStore& store);
};

}  // namespace wattcycle::tariff
