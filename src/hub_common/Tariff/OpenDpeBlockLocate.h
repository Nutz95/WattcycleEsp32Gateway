#pragma once

namespace wattcycle::tariff {

/// Pointer just after the first occurrence of `needle`, or nullptr.
const char* openDpeAfterNeedle(const char* json, const char* needle);
/// Monthly fee for `powerKva` inside an option block (abonnement.puissance_kVA).
bool openDpeFindKvaFee(const char* block, int powerKva, float& feeOut);

}  // namespace wattcycle::tariff
