#pragma once

#include <ctime>

namespace wattcycle::time_sync {

/// Thread-safe UTC breakdown. Prefers gmtime_r; uses gmtime_s on MSVC native.
inline bool gmTimeUtc(std::time_t epochUtc, std::tm& out) {
#if defined(_WIN32)
  return gmtime_s(&out, &epochUtc) == 0;
#else
  return gmtime_r(&epochUtc, &out) != nullptr;
#endif
}

}  // namespace wattcycle::time_sync
