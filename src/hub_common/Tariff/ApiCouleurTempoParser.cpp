#include "Tariff/ApiCouleurTempoParser.h"

#include "HttpApi/JsonField.h"
#include "Tariff/TempoColorCodec.h"

#include <cstring>

namespace wattcycle::tariff {

bool ApiCouleurTempoParser::parseJour(const char* json, TempoColor& color, char* dateOut,
                                      size_t dateCapacity) {
  color = TempoColor::Unknown;
  if (dateOut != nullptr && dateCapacity > 0) {
    dateOut[0] = '\0';
  }
  if (json == nullptr) {
    return false;
  }
  if (dateOut != nullptr && dateCapacity > 0) {
    wattcycle::web::extractJsonStringField(json, "dateJour", dateOut, dateCapacity);
  }
  int code = 0;
  if (wattcycle::web::extractJsonIntField(json, "codeJour", code)) {
    color = TempoColorCodec::fromCode(code);
  }
  if (color == TempoColor::Unknown) {
    char lib[16] = {};
    if (wattcycle::web::extractJsonStringField(json, "libCouleur", lib, sizeof(lib))) {
      color = TempoColorCodec::fromLabel(lib);
    }
  }
  return color != TempoColor::Unknown;
}

}  // namespace wattcycle::tariff
