#include "Tariff/TariffCatalogMerge.h"

#include "Tariff/TariffEffectiveDate.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

void mergeCatalogRates(TariffCatalogRates& dest, const TariffCatalogRates& src) {
  if (src.hasBase) {
    dest.hasBase = true;
    dest.baseRate = src.baseRate;
    if (src.baseFeePerMonth >= 1.f) {
      dest.baseFeePerMonth = src.baseFeePerMonth;
    }
  }
  if (src.hasHphc) {
    dest.hasHphc = true;
    dest.hpRate = src.hpRate;
    dest.hcRate = src.hcRate;
    if (src.hphcFeePerMonth >= 1.f) {
      dest.hphcFeePerMonth = src.hphcFeePerMonth;
    }
  }
  if (src.hasTempo) {
    dest.hasTempo = true;
    dest.tempoBlueHp = src.tempoBlueHp;
    dest.tempoBlueHc = src.tempoBlueHc;
    dest.tempoWhiteHp = src.tempoWhiteHp;
    dest.tempoWhiteHc = src.tempoWhiteHc;
    dest.tempoRedHp = src.tempoRedHp;
    dest.tempoRedHc = src.tempoRedHc;
  }
  if (src.tempoFeePerMonth >= 1.f) {
    dest.tempoFeePerMonth = src.tempoFeePerMonth;
  }

  if (src.powerKva >= 3) {
    dest.powerKva = src.powerKva;
  }

  const int destDay = TariffEffectiveDate::toYyyymmdd(dest.effectiveFrom);
  const int srcDay = TariffEffectiveDate::toYyyymmdd(src.effectiveFrom);
  if (srcDay > 0 && srcDay >= destDay) {
    std::snprintf(dest.effectiveFrom, sizeof(dest.effectiveFrom), "%s", src.effectiveFrom);
  }

  if (src.providerId[0] == '\0') {
    return;
  }
  if (dest.providerId[0] == '\0') {
    std::snprintf(dest.providerId, sizeof(dest.providerId), "%s", src.providerId);
    return;
  }
  if (std::strcmp(dest.providerId, src.providerId) != 0) {
    std::snprintf(dest.providerId, sizeof(dest.providerId), "%s", "hub_merge");
  }
}

}  // namespace wattcycle::tariff
