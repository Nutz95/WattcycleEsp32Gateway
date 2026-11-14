#include "Tariff/CalendrierHistoryParser.h"

#include "Tariff/CalendrierDayArrayParse.h"

namespace wattcycle::tariff {

bool CalendrierHistoryParser::parse(const char* json, TempoDayStore& store) {
  return CalendrierDayArrayParse::parse(json, "history", "couleur_reelle", false, store);
}

}  // namespace wattcycle::tariff
