#pragma once

#include "Display/P4TempoFields.h"
#include "Tariff/TempoStatus.h"

namespace wattcycle::display {

/// Copy hub Tempo status into the overview document fields.
void fillTempoFields(P4TempoFields& fields, const tariff::TempoStatus& status);

}  // namespace wattcycle::display
