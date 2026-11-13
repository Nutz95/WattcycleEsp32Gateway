#include "Tariff/OpenDpeHpHcFields.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

bool openDpeParseHpHcFields(const char* prixBlock, float& hp, float& hc) {
  if (prixBlock == nullptr) {
    return false;
  }
  const char* hpAt = std::strstr(prixBlock, "\"HP\"");
  const char* hcAt = std::strstr(prixBlock, "\"HC\"");
  hp = 0.f;
  hc = 0.f;
  if (hpAt != nullptr) {
    std::sscanf(hpAt, "\"HP\":%f", &hp);
  }
  if (hcAt != nullptr) {
    std::sscanf(hcAt, "\"HC\":%f", &hc);
  }
  return hp > 0.f && hc > 0.f;
}

bool openDpeParseTempoColorFields(const char* colorKey, float& hp, float& hc) {
  if (colorKey == nullptr) {
    return false;
  }
  const char* brace = std::strchr(colorKey, '{');
  if (brace == nullptr) {
    return false;
  }
  return std::sscanf(brace, "{\"HC\":%f,\"HP\":%f", &hc, &hp) == 2 ||
         std::sscanf(brace, "{\"HP\":%f,\"HC\":%f", &hp, &hc) == 2;
}

}  // namespace wattcycle::tariff
