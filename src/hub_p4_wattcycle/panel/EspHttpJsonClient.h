#pragma once

#include "Tariff/IHttpJsonClient.h"

#include <WiFiClientSecure.h>

namespace wattcycle::panel {

/// WiFiClientSecure + HTTPClient GET JSON adapter (composition-root only).
class EspHttpJsonClient : public tariff::IHttpJsonClient {
 public:
  EspHttpJsonClient();

  /// Fetch an absolute URL into `body`. Reuses one TLS client for the hub lifetime.
  bool getJson(const char* url, char* body, size_t capacity) override;

 private:
  WiFiClientSecure secureClient_;
};

}  // namespace wattcycle::panel
