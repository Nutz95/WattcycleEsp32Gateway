#include "EspHttpJsonRead.h"

#include <Arduino.h>
#include <WiFiClient.h>

namespace wattcycle::panel {

bool espHttpReadBody(HTTPClient& http, char* body, size_t capacity) {
  if (body == nullptr || capacity < 2) {
    return false;
  }
  WiFiClient* stream = http.getStreamPtr();
  if (stream == nullptr) {
    return false;
  }
  const int contentLength = http.getSize();
  if (contentLength > 0 && static_cast<size_t>(contentLength) >= capacity) {
    body[0] = '\0';
    return false;
  }
  size_t used = 0;
  int stalls = 0;
  while (http.connected() && used + 1 < capacity) {
    const size_t avail = stream->available();
    if (avail == 0) {
      if (++stalls > 200) {
        break;
      }
      delay(10);
      continue;
    }
    stalls = 0;
    const size_t room = capacity - 1 - used;
    const size_t ask = avail < room ? avail : room;
    const int got = stream->readBytes(body + used, ask);
    if (got <= 0) {
      break;
    }
    used += static_cast<size_t>(got);
  }
  body[used] = '\0';
  // Fail closed: truncated JSON must not look like a successful catalog/calendar body.
  if (used + 1 >= capacity && stream->available() > 0) {
    body[0] = '\0';
    return false;
  }
  return used > 0;
}

bool espHttpGetInto(WiFiClientSecure& secureClient, const char* url, char* body, size_t capacity) {
  HTTPClient http;
  if (!http.begin(secureClient, url)) {
    return false;
  }
  http.setTimeout(12000);
  http.setUserAgent("WattcycleHub/1.0");
  const int code = http.GET();
  if (code != 200) {
    http.end();
    return false;
  }
  const bool ok = espHttpReadBody(http, body, capacity);
  http.end();
  return ok;
}

}  // namespace wattcycle::panel
