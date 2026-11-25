#pragma once

#include <cstdint>
#include <cstring>

namespace wattcycle::shelly {

/// Where a Shelly plug is wired in the house topology.
enum class ShellyPlugFeed : uint8_t {
  Grid = 0,
  StreamAc = 1,
};

/// Wire / JSON token for a feed enum.
inline const char* shellyPlugFeedToCString(ShellyPlugFeed feed) {
  return feed == ShellyPlugFeed::StreamAc ? "streamAc" : "grid";
}

/// Parse a feed token. Returns false when the text is neither grid nor streamAc.
inline bool shellyPlugFeedFromCString(const char* text, ShellyPlugFeed& out) {
  if (text == nullptr) {
    return false;
  }
  if (std::strcmp(text, "streamAc") == 0) {
    out = ShellyPlugFeed::StreamAc;
    return true;
  }
  if (std::strcmp(text, "grid") == 0) {
    out = ShellyPlugFeed::Grid;
    return true;
  }
  return false;
}

}  // namespace wattcycle::shelly
