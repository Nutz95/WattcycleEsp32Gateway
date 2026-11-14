#pragma once

#include "Tariff/TempoDayEntry.h"

#include <cstddef>

namespace wattcycle::tariff {

/// Compact Tempo day map for hub backfill (official first, predictions fill gaps).
class TempoDayStore {
 public:
  static constexpr size_t kCapacity = 420;

  /// Insert or replace. Official rows win over predictions for the same date.
  void upsert(int yyyymmdd, TempoColor color, bool predicted);
  /// Lookup by YYYYMMDD. False when missing.
  bool find(int yyyymmdd, TempoDayEntry& out) const;
  size_t size() const;
  const TempoDayEntry* data() const;
  void clear();
  /// Copy entries from `other` (no stack temporary of a full store).
  void replaceFrom(const TempoDayStore& other);

 private:
  TempoDayEntry entries_[kCapacity] = {};
  size_t size_ = 0;
};

}  // namespace wattcycle::tariff
