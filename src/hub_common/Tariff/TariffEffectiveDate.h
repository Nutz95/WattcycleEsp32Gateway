#pragma once

#include <cstddef>

namespace wattcycle::tariff {

/// Parse / compare Tarif Bleu `effectiveFrom` dates (ISO or Open DPE DD/MM/YYYY).
class TariffEffectiveDate {
 public:
  /// Official CRE floor baked into firmware (YYYY-MM-DD).
  static constexpr const char* kOfficialIso = "2026-08-01";

  /// Normalize into `YYYY-MM-DD`. Accepts ISO or `DD/MM/YYYY`. False when unusable.
  static bool normalize(const char* raw, char* outIso, size_t capacity);
  /// Comparable YYYYMMDD integer, or 0 when invalid.
  static int toYyyymmdd(const char* isoOrRaw);
  /// True when `candidate` is strictly older than `floorIso` (invalid → treated as older).
  static bool isOlderThan(const char* candidate, const char* floorIso);
};

}  // namespace wattcycle::tariff
