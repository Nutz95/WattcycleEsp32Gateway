#include "Tariff/OpenDpeTrvParser.h"

#include "HttpApi/JsonField.h"
#include "Tariff/OpenDpeOptionParse.h"
#include "Tariff/TariffEffectiveDate.h"

#include <cstdio>

namespace wattcycle::tariff {

bool OpenDpeTrvParser::parse(const char* json, int powerKva, TariffCatalogRates& rates) {
  if (json == nullptr) {
    return false;
  }
  char dateTarif[16] = {};
  char iso[11] = {};
  if (wattcycle::web::extractJsonStringField(json, "date_tarif", dateTarif, sizeof(dateTarif)) &&
      TariffEffectiveDate::normalize(dateTarif, iso, sizeof(iso))) {
    std::snprintf(rates.effectiveFrom, sizeof(rates.effectiveFrom), "%s", iso);
  }
  // Refuse grids older than the firmware CRE floor (Open DPE is often months behind).
  if (TariffEffectiveDate::isOlderThan(rates.effectiveFrom, TariffEffectiveDate::kOfficialIso)) {
    return false;
  }

  const bool gotBase = openDpeParseBaseOption(json, powerKva, rates);
  const bool gotHphc = openDpeParseHphcOption(json, powerKva, rates);
  const bool gotTempo = openDpeParseTempoOption(json, powerKva, rates);
  if (!(gotBase || gotHphc || gotTempo)) {
    return false;
  }
  std::snprintf(rates.providerId, sizeof(rates.providerId), "%s", "open_dpe");
  return true;
}

}  // namespace wattcycle::tariff
