#pragma once

#include "Tariff/IHttpJsonClient.h"
#include "Tariff/ITariffHub.h"
#include "Tariff/TariffCatalogRates.h"
#include "Tariff/TempoDayStore.h"
#include "Tariff/TempoStatus.h"

namespace wattcycle::panel {

/// Fetches Tempo + TRV catalog via public providers; caches for HTTP / panel.
class TariffHubService : public tariff::ITariffHub {
 public:
  explicit TariffHubService(tariff::IHttpJsonClient& http);

  tariff::TempoStatus tempo() const override;
  tariff::TariffCatalogRates catalog() const override;
  const tariff::TempoDayStore& tempoDays() const override;
  uint32_t tempoDaysFetchedAt() const override;
  bool writeTempoCalendarJson(char* out, size_t capacity) override;
  char* jsonScratch(size_t& capacity) override;
  void requestRefresh() override;
  void setPowerKva(int powerKva) override;
  int powerKva() const override;
  void loop(uint32_t nowMs, uint32_t epochUtc, bool wifiUp) override;

 private:
  void applyOfficialRates();
  void refreshNow(uint32_t epochUtc, bool includeBackfill);
  bool fetchCalendrier(uint32_t epochUtc, tariff::TempoStatus& tempo,
                       tariff::TariffCatalogRates& catalog);
  bool fetchApiCouleur(uint32_t epochUtc, tariff::TempoStatus& tempo);
  bool fetchOpenDpe(uint32_t epochUtc, tariff::TariffCatalogRates& catalog);
  void runCalendarBackfill(uint32_t epochUtc);
  void overlayLiveTempoDays();
  bool inAnnounceWindow(uint32_t epochUtc) const;

  tariff::IHttpJsonClient& http_;
  tariff::TempoStatus tempo_{};
  tariff::TariffCatalogRates catalog_{};
  tariff::TempoDayStore tempoDays_{};
  /// Off-stack backfill scratch (~4 KiB). Never allocate TempoDayStore on loopTask.
  tariff::TempoDayStore backfillScratch_{};
  uint32_t tempoDaysFetchedAt_ = 0;
  uint32_t lastBackfillMs_ = 0;
  /// Off-stack JSON scratch (HTTPS + calendar encode; loopTask only).
  char body_[49152] = {};
  bool refreshRequested_ = false;
  bool wifiSeen_ = false;
  uint32_t nextRefreshMs_ = 0;
  uint32_t lastRefreshMs_ = 0;
  int powerKva_ = 9;
  int announceRetry_ = 0;
};

}  // namespace wattcycle::panel
