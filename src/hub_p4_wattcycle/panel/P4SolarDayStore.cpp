#include "P4SolarDayStore.h"

#include <SD_MMC.h>

#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace wattcycle::panel {

bool P4SolarDayStore::load(uint32_t& dayYyyymmdd, float& baselineWh, float& baselineAh) {
  dayYyyymmdd = 0;
  baselineWh = 0.0f;
  baselineAh = 0.0f;
  if (SD_MMC.cardType() == CARD_NONE) {
    return false;
  }
  File file = SD_MMC.open("/solar.day", "r");
  if (!file) {
    return false;
  }
  char line[64] = {};
  size_t used = 0;
  bool haveDay = false;
  bool haveWh = false;
  bool haveAh = false;
  while (file.available()) {
    const int next = file.read();
    if (next < 0) {
      break;
    }
    if (next == '\n' || next == '\r') {
      if (used == 0) {
        continue;
      }
      line[used] = '\0';
      used = 0;
      if (!haveDay) {
        unsigned year = 0;
        unsigned month = 0;
        unsigned day = 0;
        if (std::sscanf(line, "%u-%u-%u", &year, &month, &day) == 3) {
          dayYyyymmdd = year * 10000u + month * 100u + day;
          haveDay = true;
        }
        continue;
      }
      if (std::strncmp(line, "wh=", 3) == 0) {
        baselineWh = static_cast<float>(std::strtod(line + 3, nullptr));
        haveWh = true;
        continue;
      }
      if (std::strncmp(line, "ah=", 3) == 0) {
        baselineAh = static_cast<float>(std::strtod(line + 3, nullptr));
        haveAh = true;
      }
      continue;
    }
    if (used + 1 < sizeof(line)) {
      line[used++] = static_cast<char>(next);
    }
  }
  file.close();
  return haveDay && haveWh && haveAh && dayYyyymmdd != 0;
}

bool P4SolarDayStore::save(uint32_t dayYyyymmdd, float baselineWh, float baselineAh) {
  if (SD_MMC.cardType() == CARD_NONE || dayYyyymmdd == 0) {
    return false;
  }
  File file = SD_MMC.open("/solar.day", "w");
  if (!file) {
    return false;
  }
  char header[16] = {};
  std::snprintf(header, sizeof(header), "%04u-%02u-%02u",
                static_cast<unsigned>(dayYyyymmdd / 10000u),
                static_cast<unsigned>((dayYyyymmdd / 100u) % 100u),
                static_cast<unsigned>(dayYyyymmdd % 100u));
  file.println(header);
  file.print("wh=");
  file.println(baselineWh, 3);
  file.print("ah=");
  file.println(baselineAh, 3);
  file.close();
  return true;
}

}  // namespace wattcycle::panel
