#include "Tariff/OpenDpeBlockLocate.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

const char* openDpeAfterNeedle(const char* json, const char* needle) {
  if (json == nullptr || needle == nullptr) {
    return nullptr;
  }
  const char* at = std::strstr(json, needle);
  return at == nullptr ? nullptr : at + std::strlen(needle);
}

bool openDpeFindKvaFee(const char* block, int powerKva, float& feeOut) {
  if (block == nullptr) {
    return false;
  }
  char key[16] = {};
  std::snprintf(key, sizeof(key), "\"%d\"", powerKva);
  const char* at = std::strstr(block, key);
  if (at == nullptr) {
    return false;
  }
  at = std::strchr(at, ':');
  if (at == nullptr) {
    return false;
  }
  return std::sscanf(at + 1, "%f", &feeOut) == 1;
}

}  // namespace wattcycle::tariff
