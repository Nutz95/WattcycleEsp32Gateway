#pragma once

#include "Tariff/TempoDayStore.h"

#include <cstddef>
#include <cstdint>

namespace wattcycle::tariff {

/// Serialize a day store to a compact JSON object for `/api/tempo-calendar`.
class TempoCalendarJson {
 public:
  /// Write `{"fetchedAt":N,"source":"…","byDate":{"YYYY-MM-DD":{"c":"blue","p":false},…}}`.
  static bool write(const TempoDayStore& store, uint32_t fetchedAtEpoch, const char* source,
                    char* out, size_t capacity);
};

}  // namespace wattcycle::tariff
