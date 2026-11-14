#pragma once

#include "Tariff/TempoDayStore.h"

namespace wattcycle::tariff {

/// Walk a JSON array of day objects into a TempoDayStore (calendrier-tempo style).
class CalendrierDayArrayParse {
 public:
  /// `arrayKey` e.g. history / predictions; `colorKey` e.g. couleur_reelle / couleur_predite.
  /// When `honorConfirmed` is true, `confirmed:true` → official, else predicted.
  /// True when the array was found and walked (zero inserts still OK).
  static bool parse(const char* json, const char* arrayKey, const char* colorKey,
                    bool honorConfirmed, TempoDayStore& store);
};

}  // namespace wattcycle::tariff
