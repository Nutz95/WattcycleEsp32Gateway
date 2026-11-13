#pragma once

#include <HTTPClient.h>
#include <WiFiClientSecure.h>

#include <cstddef>

namespace wattcycle::panel {

/// Read the HTTP body into `body` until full, stalled, or disconnected.
bool espHttpReadBody(HTTPClient& http, char* body, size_t capacity);
/// GET `url` over the given TLS client into `body`.
bool espHttpGetInto(WiFiClientSecure& secureClient, const char* url, char* body, size_t capacity);

}  // namespace wattcycle::panel
