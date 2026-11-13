#include "Tariff/CalendrierTempoParser.h"

#include "HttpApi/JsonField.h"
#include "Tariff/CalendrierHpHcParse.h"
#include "Tariff/TariffEffectiveDate.h"
#include "Tariff/TempoColorCodec.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::tariff {

bool CalendrierTempoParser::parseDay(const char* json, TempoColor& color, char* dateOut,
                                     size_t dateCapacity) {
  color = TempoColor::Unknown;
  if (dateOut != nullptr && dateCapacity > 0) {
    dateOut[0] = '\0';
  }
  if (json == nullptr) {
    return false;
  }
  char status[16] = {};
  if (wattcycle::web::extractJsonStringField(json, "status", status, sizeof(status)) &&
      std::strcmp(status, "ok") != 0) {
    return false;
  }
  if (dateOut != nullptr && dateCapacity > 0) {
    wattcycle::web::extractJsonStringField(json, "date", dateOut, dateCapacity);
  }
  char couleur[16] = {};
  if (wattcycle::web::extractJsonStringField(json, "couleur", couleur, sizeof(couleur))) {
    color = TempoColorCodec::fromLabel(couleur);
  }
  if (color == TempoColor::Unknown) {
    int code = 0;
    if (wattcycle::web::extractJsonIntField(json, "code", code)) {
      color = TempoColorCodec::fromCode(code);
    }
  }
  return color != TempoColor::Unknown;
}

bool CalendrierTempoParser::parseTarifs(const char* json, TariffCatalogRates& rates) {
  if (json == nullptr) {
    return false;
  }
  const char* scope = std::strstr(json, "\"couleurs\"");
  if (scope == nullptr) {
    scope = std::strstr(json, "\"tarifs\"");
  }
  if (scope == nullptr) {
    scope = json;
  }

  const char* bleu = calendrierFindColorObject(scope, "BLEU");
  const char* blanc = calendrierFindColorObject(scope, "BLANC");
  const char* rouge = calendrierFindColorObject(scope, "ROUGE");
  float hp = 0.f;
  float hc = 0.f;
  if (!calendrierParseHpHcAfterColorKey(bleu, hp, hc)) {
    return false;
  }
  rates.tempoBlueHp = hp;
  rates.tempoBlueHc = hc;
  if (!calendrierParseHpHcAfterColorKey(blanc, hp, hc)) {
    return false;
  }
  rates.tempoWhiteHp = hp;
  rates.tempoWhiteHc = hc;
  if (!calendrierParseHpHcAfterColorKey(rouge, hp, hc)) {
    return false;
  }
  rates.tempoRedHp = hp;
  rates.tempoRedHc = hc;

  char effet[16] = {};
  char iso[11] = {};
  if (wattcycle::web::extractJsonStringField(json, "date_effet", effet, sizeof(effet)) &&
      TariffEffectiveDate::normalize(effet, iso, sizeof(iso))) {
    std::snprintf(rates.effectiveFrom, sizeof(rates.effectiveFrom), "%s", iso);
  }
  rates.hasTempo = true;
  std::snprintf(rates.providerId, sizeof(rates.providerId), "%s", "calendrier_tempo");
  return true;
}

bool CalendrierTempoParser::parseRemaining(const char* json, CalendrierRemaining& out) {
  out = {};
  if (json == nullptr) {
    return false;
  }
  int blue = -1;
  int white = -1;
  int red = -1;
  wattcycle::web::extractJsonIntField(json, "bleu", blue);
  wattcycle::web::extractJsonIntField(json, "blanc", white);
  wattcycle::web::extractJsonIntField(json, "rouge", red);
  if (blue < 0) {
    wattcycle::web::extractJsonIntField(json, "blue", blue);
  }
  if (white < 0) {
    wattcycle::web::extractJsonIntField(json, "white", white);
  }
  if (red < 0) {
    wattcycle::web::extractJsonIntField(json, "red", red);
  }
  out.blue = blue;
  out.white = white;
  out.red = red;
  return blue >= 0 || white >= 0 || red >= 0;
}

}  // namespace wattcycle::tariff
