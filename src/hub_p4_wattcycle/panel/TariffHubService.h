#pragma once

#include "Tariff/IHttpJsonClient.h"
#include "Tariff/ITariffHub.h"
#include "Tariff/TariffCatalogRates.h"
#include "Tariff/TempoStatus.h"

namespace wattcycle::panel {

/// Fetches Tempo + TRV catalog via public providers; caches for HTTP / panel.
class TariffHubService : public tariff::ITariffHub {
 public:
  explicit TariffHubService(tariff::IHttpJsonClient& http);

  tariff::TempoStatus tempo() const override;
  tariff::TariffCatalogRates catalog() const override;
  void requestRefresh() override;
  void setPowerKva(int powerKva) override;
  int powerKva() const override;
  void loop(uint32_t nowMs, uint32_t epochUtc, bool wifiUp) override;

 private:
  void applyOfficialRates();
  void refreshNow(uint32_t epochUtc);
  bool fetchCalendrier(uint32_t epochUtc, tariff::TempoStatus& tempo,
                       tariff::TariffCatalogRates& catalog);
  bool fetchApiCouleur(uint32_t epochUtc, tariff::TempoStatus& tempo);
  bool fetchOpenDpe(uint32_t epochUtc, tariff::TariffCatalogRates& catalog);
  bool inAnnounceWindow(uint32_t epochUtc) const;

  tariff::IHttpJsonClient& http_;
  tariff::TempoStatus tempo_{};
  tariff::TariffCatalogRates catalog_{};
  /// Off-stack JSON scratch (HTTPS + LVGL share the Arduino loop stack).
  char body_[4096] = {};
  bool refreshRequested_ = false;
  bool wifiSeen_ = false;
  uint32_t nextRefreshMs_ = 0;
  uint32_t lastRefreshMs_ = 0;
  int powerKva_ = 9;
  int announceRetry_ = 0;
};

}  // namespace wattcycle::panel
