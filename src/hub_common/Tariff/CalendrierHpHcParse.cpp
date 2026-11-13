#include "Tariff/CalendrierHpHcParse.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

bool calendrierParseHpHcAfterColorKey(const char* atColorKey, float& hp, float& hc) {
  if (atColorKey == nullptr) {
    return false;
  }
  const char* brace = std::strchr(atColorKey, '{');
  if (brace == nullptr) {
    return false;
  }
  return std::sscanf(brace, "{\"hp\":%f,\"hc\":%f", &hp, &hc) == 2 ||
         std::sscanf(brace, "{ \"hp\": %f, \"hc\": %f", &hp, &hc) == 2;
}

const char* calendrierFindColorObject(const char* scope, const char* colorToken) {
  if (scope == nullptr || colorToken == nullptr) {
    return nullptr;
  }
  char tight[24] = {};
  char spaced[24] = {};
  std::snprintf(tight, sizeof(tight), "\"%s\":{", colorToken);
  std::snprintf(spaced, sizeof(spaced), "\"%s\": {", colorToken);
  const char* hit = std::strstr(scope, tight);
  if (hit != nullptr) {
    return hit;
  }
  return std::strstr(scope, spaced);
}

}  // namespace wattcycle::tariff
