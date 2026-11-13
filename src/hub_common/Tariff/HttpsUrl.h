#pragma once

#include <cstddef>

namespace wattcycle::tariff {

/// Build an HTTPS absolute URL from host + path (scheme assembled at runtime).
void buildHttpsUrl(char* out, size_t capacity, const char* host, const char* path);

}  // namespace wattcycle::tariff
