#pragma once

#include <cstddef>

namespace wattcycle::tariff {

/// Outbound GET that returns a JSON body into a caller buffer.
class IHttpJsonClient {
 public:
  virtual ~IHttpJsonClient() = default;

  /// Fetch `url` into `body`. False on transport / HTTP / overflow errors.
  virtual bool getJson(const char* url, char* body, size_t capacity) = 0;
};

}  // namespace wattcycle::tariff
