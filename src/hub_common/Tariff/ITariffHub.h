#pragma once

#include "Tariff/TariffCatalogRates.h"
#include "Tariff/TempoDayStore.h"
#include "Tariff/TempoStatus.h"

#include <cstddef>
#include <cstdint>

namespace wattcycle::tariff {

/// Hub tariff cache + refresh orchestration (wired at the composition root).
class ITariffHub {
 public:
  virtual ~ITariffHub() = default;

  /// Latest Tempo colors (may be Unknown until first successful fetch).
  virtual TempoStatus tempo() const = 0;
  /// Latest TRV catalog rates (empty until a provider succeeds).
  virtual TariffCatalogRates catalog() const = 0;
  /// Backfilled Tempo day map (history + confirmed/predicted).
  virtual const TempoDayStore& tempoDays() const = 0;
  /// Epoch when the day map was last filled (0 if never).
  virtual uint32_t tempoDaysFetchedAt() const = 0;
  /// Encode calendar JSON into caller buffer (reuses hub scratch when possible).
  virtual bool writeTempoCalendarJson(char* out, size_t capacity) = 0;
  /// Single HTTPS/JSON scratch shared with calendar encode (loopTask only).
  virtual char* jsonScratch(size_t& capacity) = 0;
  /// Force a refresh on the next loop tick (admin button / POST).
  virtual void requestRefresh() = 0;
  /// Subscribed power for abo + Base energy tier (3–36 kVA). Reapplies official fees.
  virtual void setPowerKva(int powerKva) = 0;
  /// Current subscribed power used by the catalog.
  virtual int powerKva() const = 0;
  /// Periodic refresh when Wi-Fi is up. `epochUtc` may be 0 until NTP syncs.
  virtual void loop(uint32_t nowMs, uint32_t epochUtc, bool wifiUp) = 0;
};

}  // namespace wattcycle::tariff
