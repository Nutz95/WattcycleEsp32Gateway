#pragma once

namespace wattcycle::tariff {

/// Parse `"HP"` / `"HC"` number fields under a prix_kWh object.
bool openDpeParseHpHcFields(const char* prixBlock, float& hp, float& hc);
/// Parse a Tempo color object `{"HC":…,"HP":…}` after a color key.
bool openDpeParseTempoColorFields(const char* colorKey, float& hp, float& hc);

}  // namespace wattcycle::tariff
