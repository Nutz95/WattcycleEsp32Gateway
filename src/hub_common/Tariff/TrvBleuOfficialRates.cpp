#include "Tariff/TrvBleuOfficialRates.h"

#include "Tariff/TariffEffectiveDate.h"

#include <cstdio>

namespace wattcycle::tariff {
namespace {

struct FeeRow {
  int kva;
  float baseFee;
  float hphcFee;
  float tempoFee;
};

// Monthly abo € TTC — grille applicable au 1er août 2026.
constexpr FeeRow kFees[] = {
    {3, 12.13f, 12.13f, 0.f},     {6, 15.86f, 15.86f, 15.80f}, {9, 19.88f, 19.88f, 19.70f},
    {12, 23.76f, 23.76f, 23.50f}, {15, 27.40f, 27.40f, 27.01f}, {18, 31.14f, 31.14f, 30.69f},
    {24, 39.14f, 39.14f, 38.21f}, {30, 46.47f, 46.47f, 45.82f}, {36, 53.88f, 53.88f, 53.76f},
};

const FeeRow* feeFor(int powerKva) {
  for (const FeeRow& row : kFees) {
    if (row.kva == powerKva) {
      return &row;
    }
  }
  return nullptr;
}

}  // namespace

bool TrvBleuOfficialRates::fill(int powerKva, TariffCatalogRates& rates) {
  const FeeRow* fee = feeFor(powerKva);
  if (fee == nullptr) {
    return false;
  }

  // Energy €/kWh TTC — same CRE grid.
  rates.hasBase = true;
  rates.baseRate = powerKva <= 6 ? 0.2001f : 0.1985f;
  rates.baseFeePerMonth = fee->baseFee;

  rates.hasHphc = true;
  rates.hpRate = 0.2142f;
  rates.hcRate = 0.1589f;
  rates.hphcFeePerMonth = fee->hphcFee;

  rates.hasTempo = true;
  rates.tempoBlueHp = 0.1654f;
  rates.tempoBlueHc = 0.1356f;
  rates.tempoWhiteHp = 0.1921f;
  rates.tempoWhiteHc = 0.1536f;
  rates.tempoRedHp = 0.7295f;
  rates.tempoRedHc = 0.1615f;
  if (fee->tempoFee >= 1.f) {
    rates.tempoFeePerMonth = fee->tempoFee;
  }

  rates.powerKva = powerKva;
  std::snprintf(rates.effectiveFrom, sizeof(rates.effectiveFrom), "%s",
                TariffEffectiveDate::kOfficialIso);
  rates.stale = false;
  std::snprintf(rates.providerId, sizeof(rates.providerId), "%s", "trv_officiel_2026_08");
  return true;
}

}  // namespace wattcycle::tariff
