#include "EspHttpJsonClient.h"

#include "EspHttpJsonRead.h"

#include <WiFi.h>

namespace wattcycle::panel {

EspHttpJsonClient::EspHttpJsonClient() {
  secureClient_.setInsecure();
}

bool EspHttpJsonClient::getJson(const char* url, char* body, size_t capacity) {
  if (url == nullptr || body == nullptr || capacity < 2) {
    return false;
  }
  body[0] = '\0';
  if (WiFi.status() != WL_CONNECTED) {
    return false;
  }
  return espHttpGetInto(secureClient_, url, body, capacity);
}

}  // namespace wattcycle::panel
