#include "Ac5000/NullEcoflowAc5000Client.h"

#include "Util/SafeCopy.h"

namespace wattcycle::ac5000 {

bool NullEcoflowAc5000Client::poll(telemetry::Ac5000Telemetry& out) {
  out.linkFresh = false;
  out.meterValid = false;
  wattcycle::util::copyCString(out.lastError, sizeof(out.lastError), "disabled");
  return false;
}

}  // namespace wattcycle::ac5000
