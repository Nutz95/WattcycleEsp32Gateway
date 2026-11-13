#pragma once

namespace wattcycle::tariff {

/// Read `"hp"` / `"hc"` floats from the object that follows a color key token.
bool calendrierParseHpHcAfterColorKey(const char* atColorKey, float& hp, float& hc);
/// Find `"COLOR":{` (optional space) inside `scope`.
const char* calendrierFindColorObject(const char* scope, const char* colorToken);

}  // namespace wattcycle::tariff
