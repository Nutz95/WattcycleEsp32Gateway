#pragma once

#include <FS.h>

#include <cstddef>
#include <cstdint>

namespace wattcycle::web {

/// Build a weak ETag from file contents; false when the path is missing.
bool computeFileEtag(fs::FS& volume, const char* path, char* out, size_t capacity);

}  // namespace wattcycle::web
