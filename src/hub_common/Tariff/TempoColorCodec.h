#pragma once

#include "Tariff/TempoColor.h"

namespace wattcycle::tariff {

/// Map provider codes / labels onto TempoColor (pure, host-testable).
class TempoColorCodec {
 public:
  /// codeJour / code: 1 blue, 2 white, 3 red; anything else → Unknown.
  static TempoColor fromCode(int code);
  /// Accepts BLEU/BLANC/ROUGE, Bleu/Blanc/Rouge, blue/white/red (case-insensitive).
  static TempoColor fromLabel(const char* label);
  /// Short ASCII label for JSON / UI ("blue" / "white" / "red" / "unknown").
  static const char* toAscii(TempoColor color);
};

}  // namespace wattcycle::tariff
