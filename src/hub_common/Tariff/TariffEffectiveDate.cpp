#include "Tariff/TariffEffectiveDate.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

bool TariffEffectiveDate::normalize(const char* raw, char* outIso, size_t capacity) {
  if (raw == nullptr || outIso == nullptr || capacity < 11) {
    return false;
  }
  outIso[0] = '\0';
  int y = 0;
  int m = 0;
  int d = 0;
  if (std::sscanf(raw, "%4d-%2d-%2d", &y, &m, &d) == 3) {
    if (y < 2000 || m < 1 || m > 12 || d < 1 || d > 31) {
      return false;
    }
    std::snprintf(outIso, capacity, "%04d-%02d-%02d", y, m, d);
    return true;
  }
  if (std::sscanf(raw, "%2d/%2d/%4d", &d, &m, &y) == 3) {
    if (y < 2000 || m < 1 || m > 12 || d < 1 || d > 31) {
      return false;
    }
    std::snprintf(outIso, capacity, "%04d-%02d-%02d", y, m, d);
    return true;
  }
  return false;
}

int TariffEffectiveDate::toYyyymmdd(const char* isoOrRaw) {
  char iso[11] = {};
  if (!normalize(isoOrRaw, iso, sizeof(iso))) {
    return 0;
  }
  int y = 0;
  int m = 0;
  int d = 0;
  if (std::sscanf(iso, "%4d-%2d-%2d", &y, &m, &d) != 3) {
    return 0;
  }
  return y * 10000 + m * 100 + d;
}

bool TariffEffectiveDate::isOlderThan(const char* candidate, const char* floorIso) {
  const int cand = toYyyymmdd(candidate);
  const int floor = toYyyymmdd(floorIso);
  if (floor <= 0) {
    return false;
  }
  if (cand <= 0) {
    return true;
  }
  return cand < floor;
}

}  // namespace wattcycle::tariff
