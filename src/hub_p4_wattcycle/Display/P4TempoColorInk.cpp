#include "Display/P4TempoColorInk.h"

#include "Display/P4OverviewStyle.h"

namespace wattcycle::display {

uint32_t p4TempoColorInk(tariff::TempoColor color) {
  switch (color) {
    case tariff::TempoColor::Blue:
      return 0x3B82F6;
    case tariff::TempoColor::White:
      return 0xE5E7EB;
    case tariff::TempoColor::Red:
      return 0xEF4444;
    case tariff::TempoColor::Unknown:
    default:
      return kMuted;
  }
}

const char* p4TempoShortFr(tariff::TempoColor color) {
  switch (color) {
    case tariff::TempoColor::Blue:
      return "Bleu";
    case tariff::TempoColor::White:
      return "Blanc";
    case tariff::TempoColor::Red:
      return "Rouge";
    case tariff::TempoColor::Unknown:
    default:
      return "?";
  }
}

}  // namespace wattcycle::display
