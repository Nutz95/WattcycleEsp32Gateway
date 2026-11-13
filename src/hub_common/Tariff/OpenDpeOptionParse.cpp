#include "Tariff/OpenDpeOptionParse.h"

#include "Tariff/OpenDpeBlockLocate.h"
#include "Tariff/OpenDpeHpHcFields.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

bool openDpeParseBaseOption(const char* json, int powerKva, TariffCatalogRates& rates) {
  const char* baseBlock = openDpeAfterNeedle(json, "\"base\"");
  if (baseBlock == nullptr) {
    return false;
  }
  float rate = 0.f;
  const char* prix = std::strstr(baseBlock, "\"prix_kWh\"");
  if (prix == nullptr || std::sscanf(prix, "\"prix_kWh\":%f", &rate) != 1 || rate <= 0.f) {
    return false;
  }
  rates.baseRate = rate;
  rates.hasBase = true;
  float fee = 0.f;
  if (openDpeFindKvaFee(baseBlock, powerKva, fee) && fee >= 1.f) {
    rates.baseFeePerMonth = fee;
  }
  return true;
}

bool openDpeParseHphcOption(const char* json, int powerKva, TariffCatalogRates& rates) {
  const char* hphcBlock = openDpeAfterNeedle(json, "\"heures_creuses\"");
  if (hphcBlock == nullptr) {
    hphcBlock = openDpeAfterNeedle(json, "\"HC/HP\"");
  }
  if (hphcBlock == nullptr) {
    hphcBlock = openDpeAfterNeedle(json, "\"HC\\/HP\"");
  }
  if (hphcBlock == nullptr) {
    return false;
  }
  float hp = 0.f;
  float hc = 0.f;
  const char* prix = std::strstr(hphcBlock, "\"prix_kWh\"");
  if (!openDpeParseHpHcFields(prix, hp, hc)) {
    return false;
  }
  rates.hpRate = hp;
  rates.hcRate = hc;
  rates.hasHphc = true;
  float fee = 0.f;
  if (openDpeFindKvaFee(hphcBlock, powerKva, fee) && fee >= 1.f) {
    rates.hphcFeePerMonth = fee;
  }
  return true;
}

bool openDpeParseTempoOption(const char* json, int powerKva, TariffCatalogRates& rates) {
  const char* tempoBlock = openDpeAfterNeedle(json, "\"tempo\"");
  if (tempoBlock == nullptr) {
    return false;
  }
  const char* bleu = std::strstr(tempoBlock, "\"bleu\"");
  const char* blanc = std::strstr(tempoBlock, "\"blanc\"");
  const char* rouge = std::strstr(tempoBlock, "\"rouge\"");
  float hp = 0.f;
  float hc = 0.f;
  if (!openDpeParseTempoColorFields(bleu, hp, hc)) {
    return false;
  }
  rates.tempoBlueHp = hp;
  rates.tempoBlueHc = hc;
  if (!openDpeParseTempoColorFields(blanc, hp, hc)) {
    return false;
  }
  rates.tempoWhiteHp = hp;
  rates.tempoWhiteHc = hc;
  if (!openDpeParseTempoColorFields(rouge, hp, hc)) {
    return false;
  }
  rates.tempoRedHp = hp;
  rates.tempoRedHc = hc;
  rates.hasTempo = true;
  float fee = 0.f;
  if (openDpeFindKvaFee(tempoBlock, powerKva, fee) && fee >= 1.f) {
    rates.tempoFeePerMonth = fee;
  }
  return true;
}

}  // namespace wattcycle::tariff
