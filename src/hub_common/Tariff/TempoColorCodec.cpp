#include "Tariff/TempoColorCodec.h"

#include <cctype>
#include <cstddef>
#include <cstring>

namespace wattcycle::tariff {
namespace {

struct LabelRow {
  const char* label;
  TempoColor color;
};

struct AsciiRow {
  TempoColor color;
  const char* ascii;
};

constexpr LabelRow kLabels[] = {
    {"BLEU", TempoColor::Blue},   {"Bleu", TempoColor::Blue},   {"blue", TempoColor::Blue},
    {"BLANC", TempoColor::White}, {"Blanc", TempoColor::White}, {"white", TempoColor::White},
    {"ROUGE", TempoColor::Red},   {"Rouge", TempoColor::Red},   {"red", TempoColor::Red},
};

constexpr AsciiRow kAscii[] = {
    {TempoColor::Blue, "blue"},
    {TempoColor::White, "white"},
    {TempoColor::Red, "red"},
    {TempoColor::Unknown, "unknown"},
};

constexpr TempoColor kByCode[] = {
    TempoColor::Unknown,
    TempoColor::Blue,
    TempoColor::White,
    TempoColor::Red,
};

bool eqIgnoreCase(const char* a, const char* b) {
  if (a == nullptr || b == nullptr) {
    return false;
  }
  while (*a != '\0' && *b != '\0') {
    if (std::tolower(static_cast<unsigned char>(*a)) !=
        std::tolower(static_cast<unsigned char>(*b))) {
      return false;
    }
    ++a;
    ++b;
  }
  return *a == '\0' && *b == '\0';
}

}  // namespace

TempoColor TempoColorCodec::fromCode(int code) {
  if (code < 0 || static_cast<size_t>(code) >= sizeof(kByCode) / sizeof(kByCode[0])) {
    return TempoColor::Unknown;
  }
  return kByCode[code];
}

TempoColor TempoColorCodec::fromLabel(const char* label) {
  if (label == nullptr || label[0] == '\0') {
    return TempoColor::Unknown;
  }
  for (const LabelRow& row : kLabels) {
    if (eqIgnoreCase(label, row.label)) {
      return row.color;
    }
  }
  return TempoColor::Unknown;
}

const char* TempoColorCodec::toAscii(TempoColor color) {
  for (const AsciiRow& row : kAscii) {
    if (row.color == color) {
      return row.ascii;
    }
  }
  return "unknown";
}

}  // namespace wattcycle::tariff
