#include "Tariff/TempoDayStore.h"

namespace wattcycle::tariff {

void TempoDayStore::upsert(int yyyymmdd, TempoColor color, bool predicted) {
  if (yyyymmdd < 20000101 || color == TempoColor::Unknown) {
    return;
  }
  for (size_t i = 0; i < size_; ++i) {
    if (entries_[i].yyyymmdd != yyyymmdd) {
      continue;
    }
    if (entries_[i].predicted && !predicted) {
      entries_[i].color = color;
      entries_[i].predicted = false;
      return;
    }
    if (!entries_[i].predicted && predicted) {
      return;
    }
    entries_[i].color = color;
    entries_[i].predicted = predicted;
    return;
  }
  if (size_ >= kCapacity) {
    return;
  }
  entries_[size_].yyyymmdd = yyyymmdd;
  entries_[size_].color = color;
  entries_[size_].predicted = predicted;
  ++size_;
}

bool TempoDayStore::find(int yyyymmdd, TempoDayEntry& out) const {
  for (size_t i = 0; i < size_; ++i) {
    if (entries_[i].yyyymmdd == yyyymmdd) {
      out = entries_[i];
      return true;
    }
  }
  return false;
}

size_t TempoDayStore::size() const {
  return size_;
}

const TempoDayEntry* TempoDayStore::data() const {
  return entries_;
}

void TempoDayStore::clear() {
  size_ = 0;
}

void TempoDayStore::replaceFrom(const TempoDayStore& other) {
  if (this == &other) {
    return;
  }
  size_ = other.size_;
  for (size_t i = 0; i < size_; ++i) {
    entries_[i] = other.entries_[i];
  }
}

}  // namespace wattcycle::tariff
