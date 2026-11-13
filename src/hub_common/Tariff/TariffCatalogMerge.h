#pragma once

#include "Tariff/TariffCatalogRates.h"

namespace wattcycle::tariff {

/// Merge provider rates into `dest` without clearing unrelated fields.
void mergeCatalogRates(TariffCatalogRates& dest, const TariffCatalogRates& src);

}  // namespace wattcycle::tariff
