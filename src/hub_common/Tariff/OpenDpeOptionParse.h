#pragma once

#include "Tariff/TariffCatalogRates.h"

namespace wattcycle::tariff {

/// Fill Base rate (+ fee) from an Open DPE `base` option block.
bool openDpeParseBaseOption(const char* json, int powerKva, TariffCatalogRates& rates);
/// Fill HC/HP rates (+ fee). Accepts `heures_creuses` or legacy `HC/HP`.
bool openDpeParseHphcOption(const char* json, int powerKva, TariffCatalogRates& rates);
/// Fill Tempo color rates (+ fee) from an Open DPE `tempo` option block.
bool openDpeParseTempoOption(const char* json, int powerKva, TariffCatalogRates& rates);

}  // namespace wattcycle::tariff
