#include "Display/P4TempoBoardSync.h"

namespace wattcycle::display {

void fillTempoFields(P4TempoFields& fields, const tariff::TempoStatus& status) {
  fields.today = status.today;
  fields.tomorrow = status.tomorrow;
  fields.ready = status.ready;
}

}  // namespace wattcycle::display
