#include "Tariff/CalendrierPredictionsParser.h"

#include "Tariff/CalendrierDayArrayParse.h"

namespace wattcycle::tariff {

bool CalendrierPredictionsParser::parse(const char* json, TempoDayStore& store) {
  return CalendrierDayArrayParse::parse(json, "predictions", "couleur_predite", true, store);
}

}  // namespace wattcycle::tariff
