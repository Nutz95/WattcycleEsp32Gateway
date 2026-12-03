#pragma once

#include <cstddef>
#include <cstdint>
#include <ctime>

namespace wattcycle::storage {

struct HistorySample {
  std::time_t epochUtc = 0;
  uint8_t socPercent = 0;
  float packVoltageV = 0;
  float packCurrentA = 0;
  float packPowerW = 0;
  float solarVoltageV = 0;
  float solarCurrentA = 0;
  float solarPowerW = 0;
  bool packValid = false;
  bool solarValid = false;
  /// Extended columns (CSV v2+); older day files omit these.
  float packRemainingAh = 0;
  float packMosTempC = 0;
  float packPcbTempC = 0;
  float solarEnergyWh = 0;
  float solarCapacityAh = 0;
  /// EcoFlow columns (CSV v3+). Older rows omit them. Recorded while the station link is up.
  bool ecoValid = false;
  uint8_t ecoSocPercent = 0;
  int16_t ecoAcOutW = 0;
  int16_t ecoAcInW = 0;
  int16_t ecoDcOutW = 0;
  int16_t ecoUsbOutW = 0;
  /// Smart Meter Dual CT columns (CSV v4+). Older rows omit them.
  bool smValid = false;
  int16_t smGridW = 0;
  uint32_t smEnergyWh = 0;
  /// EF Stream / AC5000 columns (CSV v5+). Older rows omit them.
  bool streamValid = false;
  uint8_t streamSocPercent = 0;
  int16_t streamBattW = 0;
  int16_t streamGridW = 0;
  int16_t streamLoadW = 0;
};

/// Called once with total byte size before chunks (may be 0 if unknown).
using HistoryStreamBegin = bool (*)(size_t totalBytes, void* user);
/// Chunk sink for day CSV streaming. Return false to abort.
using HistoryChunkSink = bool (*)(const uint8_t* data, size_t length, void* user);

/// Day files: /history/YYYY/MM/YYYY-MM-DD.csv. Legacy flat files stay readable.
class IDailyHistoryStore {
 public:
  virtual ~IDailyHistoryStore() = default;
  /// Mount or open the history volume.
  virtual bool begin() = 0;
  /// True when day files can be listed and written.
  virtual bool isReady() const = 0;
  /// Append one pack/solar/eco sample row for the current UTC day.
  virtual void append(const HistorySample& sample) = 0;
  /// Fills out[i] with "YYYY-MM-DD"; returns count written.
  virtual size_t listDays(char out[][11], size_t maxDays) const = 0;
  /// Fills out[i] with "YYYY-MM", newest first.
  virtual size_t listPeriods(char out[][8], size_t maxPeriods) const = 0;
  /// Fills out[i] with "YYYY-MM-DD" for one UTC month, newest first.
  virtual size_t listMonthDays(int year, int month, char out[][11], size_t maxDays) const = 0;
  /// Stream day CSV via begin+sink (no Arduino File in the contract). False = missing/error.
  virtual bool streamDay(const char* yyyymmdd, HistoryStreamBegin begin, HistoryChunkSink sink,
                         void* user) const = 0;
};

}  // namespace wattcycle::storage
