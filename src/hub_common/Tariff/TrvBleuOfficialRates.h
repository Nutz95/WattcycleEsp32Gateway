#pragma once

#include "Tariff/TariffCatalogRates.h"

namespace wattcycle::tariff {

/// Official Tarif Bleu TTC grid (CRE / EDF), effective 2026-08-01.
class TrvBleuOfficialRates {
 public:
  /// Fill Base / HC-HP / Tempo rates + abo for `powerKva`. Always succeeds for 3–36 kVA.
  static bool fill(int powerKva, TariffCatalogRates& rates);
};

}  // namespace wattcycle::tariff
