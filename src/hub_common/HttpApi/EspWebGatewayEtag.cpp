#include "HttpApi/EspWebGatewayEtag.h"

#include <cstdio>

namespace wattcycle::web {
namespace {

uint32_t fnv1aFile(File& file) {
  uint32_t hash = 2166136261u;
  while (file.available()) {
    hash ^= static_cast<uint32_t>(file.read());
    hash *= 16777619u;
  }
  return hash;
}

void formatEtag(uint32_t hash, char* out, size_t capacity) {
  std::snprintf(out, capacity, "\"%08x\"", static_cast<unsigned>(hash));
}

}  // namespace

bool computeFileEtag(fs::FS& volume, const char* path, char* out, size_t capacity) {
  if (!volume.exists(path)) {
    out[0] = '\0';
    return false;
  }
  File file = volume.open(path, "r");
  if (!file) {
    out[0] = '\0';
    return false;
  }
  formatEtag(fnv1aFile(file), out, capacity);
  file.close();
  return true;
}

}  // namespace wattcycle::web
