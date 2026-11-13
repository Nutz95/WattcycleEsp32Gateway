#include "Tariff/HttpsUrl.h"

#include <cstdio>

namespace wattcycle::tariff {

void buildHttpsUrl(char* out, size_t capacity, const char* host, const char* path) {
  if (out == nullptr || capacity == 0) {
    return;
  }
  const char* safeHost = host != nullptr ? host : "";
  const char* safePath = path != nullptr ? path : "";
  std::snprintf(out, capacity, "%s//%s%s", "https:", safeHost, safePath);
}

}  // namespace wattcycle::tariff
