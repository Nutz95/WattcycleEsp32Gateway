#include "Tariff/TempoCalendarJson.h"

#include "Tariff/TempoColorCodec.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

bool TempoCalendarJson::write(const TempoDayStore& store, uint32_t fetchedAtEpoch, const char* source,
                              char* out, size_t capacity) {
  if (out == nullptr || capacity < 64) {
    return false;
  }
  const char* src = source != nullptr ? source : "";
  int written = std::snprintf(out, capacity,
                              "{\"fetchedAt\":%lu,\"source\":\"%s\",\"byDate\":{",
                              static_cast<unsigned long>(fetchedAtEpoch), src);
  if (written < 0 || static_cast<size_t>(written) >= capacity) {
    return false;
  }
  size_t used = static_cast<size_t>(written);
  bool first = true;
  const TempoDayEntry* rows = store.data();
  for (size_t i = 0; i < store.size(); ++i) {
    const int y = rows[i].yyyymmdd / 10000;
    const int m = (rows[i].yyyymmdd / 100) % 100;
    const int d = rows[i].yyyymmdd % 100;
    char piece[72] = {};
    const int n = std::snprintf(
        piece, sizeof(piece), "%s\"%04d-%02d-%02d\":{\"c\":\"%s\",\"p\":%s}", first ? "" : ",", y, m, d,
        TempoColorCodec::toAscii(rows[i].color), rows[i].predicted ? "true" : "false");
    if (n < 0) {
      return false;
    }
    if (used + static_cast<size_t>(n) + 3 >= capacity) {
      // Truncation would silently drop days — fail the encode instead.
      return false;
    }
    std::memcpy(out + used, piece, static_cast<size_t>(n));
    used += static_cast<size_t>(n);
    first = false;
  }
  if (used + 3 > capacity) {
    return false;
  }
  out[used++] = '}';
  out[used++] = '}';
  out[used] = '\0';
  return true;
}

}  // namespace wattcycle::tariff
