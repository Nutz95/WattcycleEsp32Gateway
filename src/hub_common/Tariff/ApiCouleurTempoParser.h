#pragma once

#include "Tariff/TempoColor.h"

#include <cstddef>

namespace wattcycle::tariff {

/// Parse api-couleur-tempo.fr jourTempo / tarifs payloads.
class ApiCouleurTempoParser {
 public:
  /// dateJour + codeJour (or libCouleur).
  static bool parseJour(const char* json, TempoColor& color, char* dateOut, size_t dateCapacity);
};

}  // namespace wattcycle::tariff
