#include "Tariff/CalendrierDayArrayParse.h"

#include "HttpApi/JsonField.h"
#include "Tariff/TariffEffectiveDate.h"
#include "Tariff/TempoColorCodec.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

bool CalendrierDayArrayParse::parse(const char* json, const char* arrayKey, const char* colorKey,
                                    bool honorConfirmed, TempoDayStore& store) {
  if (json == nullptr || arrayKey == nullptr || colorKey == nullptr) {
    return false;
  }
  char needle[48] = {};
  std::snprintf(needle, sizeof(needle), "\"%s\"", arrayKey);
  const char* root = std::strstr(json, needle);
  if (root == nullptr) {
    return false;
  }
  const char* cursor = std::strchr(root, '[');
  if (cursor == nullptr) {
    return false;
  }
  ++cursor;
  while (cursor != nullptr && *cursor != '\0' && *cursor != ']') {
    const char* obj = std::strchr(cursor, '{');
    if (obj == nullptr) {
      break;
    }
    const char* end = std::strchr(obj, '}');
    if (end == nullptr) {
      break;
    }
    char slice[512] = {};
    const size_t len = static_cast<size_t>(end - obj + 1);
    if (len >= sizeof(slice)) {
      cursor = end + 1;
      continue;
    }
    std::memcpy(slice, obj, len);
    slice[len] = '\0';
    char dateRaw[16] = {};
    char colorRaw[24] = {};
    if (wattcycle::web::extractJsonStringField(slice, "date", dateRaw, sizeof(dateRaw)) &&
        wattcycle::web::extractJsonStringField(slice, colorKey, colorRaw, sizeof(colorRaw))) {
      bool predicted = false;
      if (honorConfirmed) {
        bool confirmed = false;
        wattcycle::web::extractJsonBoolField(slice, "confirmed", confirmed);
        predicted = !confirmed;
      }
      const int day = TariffEffectiveDate::toYyyymmdd(dateRaw);
      const TempoColor color = TempoColorCodec::fromLabel(colorRaw);
      store.upsert(day, color, predicted);
    }
    cursor = end + 1;
  }
  return true;
}

}  // namespace wattcycle::tariff
