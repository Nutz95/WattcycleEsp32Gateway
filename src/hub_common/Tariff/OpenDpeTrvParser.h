#pragma once

#include "Tariff/TariffCatalogRates.h"

namespace wattcycle::tariff {

/// Parse open-dpe.fr electricity.php?tarif=EDF_bleu JSON into Base / HC-HP / Tempo.
class OpenDpeTrvParser {
 public:
  /// Fill rates for the given subscribed power (kVA). False when the payload is unusable.
  static bool parse(const char* json, int powerKva, TariffCatalogRates& rates);
};

}  // namespace wattcycle::tariff
