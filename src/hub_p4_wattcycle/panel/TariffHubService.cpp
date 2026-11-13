#include "TariffHubService.h"

#include "Tariff/ApiCouleurTempoParser.h"
#include "Tariff/CalendrierRemaining.h"
#include "Tariff/CalendrierTempoParser.h"
#include "Tariff/HttpsUrl.h"
#include "Tariff/OpenDpeTrvParser.h"
#include "Tariff/TariffCatalogMerge.h"
#include "Tariff/TariffEffectiveDate.h"
#include "Tariff/TrvBleuOfficialRates.h"

#include <Arduino.h>

#include <cstdio>
#include <ctime>
#include <cstring>

namespace wattcycle::panel {
namespace {

constexpr uint32_t kRefreshIntervalMs = 12u * 60u * 60u * 1000u;
constexpr uint32_t kFirstFetchDelayMs = 20000u;
constexpr int kAnnounceHour = 10;
constexpr int kAnnounceMinute = 35;

}  // namespace

TariffHubService::TariffHubService(tariff::IHttpJsonClient& http) : http_(http) {}

tariff::TempoStatus TariffHubService::tempo() const {
  return tempo_;
}

tariff::TariffCatalogRates TariffHubService::catalog() const {
  return catalog_;
}

void TariffHubService::requestRefresh() {
  refreshRequested_ = true;
  nextRefreshMs_ = 0;
}

void TariffHubService::setPowerKva(int powerKva) {
  if (powerKva < 3 || powerKva > 36) {
    return;
  }
  if (powerKva == powerKva_ && catalog_.powerKva == powerKva) {
    return;
  }
  powerKva_ = powerKva;
  applyOfficialRates();
}

int TariffHubService::powerKva() const {
  return powerKva_;
}

void TariffHubService::applyOfficialRates() {
  tariff::TariffCatalogRates official = {};
  if (!tariff::TrvBleuOfficialRates::fill(powerKva_, official)) {
    return;
  }
  tariff::mergeCatalogRates(catalog_, official);
  catalog_.powerKva = powerKva_;
  catalog_.stale = tariff::TariffEffectiveDate::isOlderThan(
      catalog_.effectiveFrom, tariff::TariffEffectiveDate::kOfficialIso);
}

bool TariffHubService::inAnnounceWindow(uint32_t epochUtc) const {
  if (epochUtc == 0) {
    return false;
  }
  const std::time_t raw = static_cast<std::time_t>(epochUtc);
  struct tm local = {};
  if (localtime_r(&raw, &local) == nullptr) {
    return false;
  }
  const int minutes = local.tm_hour * 60 + local.tm_min;
  const int start = kAnnounceHour * 60 + kAnnounceMinute;
  return minutes >= start && minutes < start + 180;
}

void TariffHubService::loop(uint32_t nowMs, uint32_t epochUtc, bool wifiUp) {
  if (!wifiUp) {
    wifiSeen_ = false;
    return;
  }
  if (!wifiSeen_) {
    wifiSeen_ = true;
    if (nextRefreshMs_ == 0 && !refreshRequested_) {
      nextRefreshMs_ = nowMs + kFirstFetchDelayMs;
    }
  }
  const bool due = refreshRequested_ ||
                   (nextRefreshMs_ != 0 && static_cast<int32_t>(nowMs - nextRefreshMs_) >= 0);
  const bool announceRetry =
      inAnnounceWindow(epochUtc) && tempo_.tomorrow == tariff::TempoColor::Unknown &&
      (lastRefreshMs_ == 0 || static_cast<int32_t>(nowMs - lastRefreshMs_) >= 10 * 60 * 1000);
  if (!due && !announceRetry) {
    return;
  }
  refreshNow(epochUtc);
  refreshRequested_ = false;
  lastRefreshMs_ = nowMs;
  nextRefreshMs_ = nowMs + kRefreshIntervalMs;
  if (announceRetry && tempo_.tomorrow == tariff::TempoColor::Unknown && announceRetry_ < 4) {
    ++announceRetry_;
    nextRefreshMs_ = nowMs + (10u + static_cast<uint32_t>(announceRetry_) * 10u) * 60u * 1000u;
  } else if (tempo_.tomorrow != tariff::TempoColor::Unknown) {
    announceRetry_ = 0;
  }
}

void TariffHubService::refreshNow(uint32_t epochUtc) {
  Serial.println("tariff: refresh");
  tariff::TempoStatus nextTempo = tempo_;
  tariff::TariffCatalogRates nextCatalog = catalog_;
  // Official CRE/EDF grid first (Open DPE is often months stale).
  tariff::TariffCatalogRates official = {};
  if (tariff::TrvBleuOfficialRates::fill(powerKva_, official)) {
    tariff::mergeCatalogRates(nextCatalog, official);
    nextCatalog.powerKva = powerKva_;
  }
  bool tempoOk = fetchCalendrier(epochUtc, nextTempo, nextCatalog);
  if (!tempoOk) {
    tempoOk = fetchApiCouleur(epochUtc, nextTempo);
  }
  // Open DPE only fills gaps — never overrides official Base/HC-HP/abo.
  tariff::TariffCatalogRates openDpe = {};
  if (fetchOpenDpe(epochUtc, openDpe)) {
    if (!nextCatalog.hasBase && openDpe.hasBase) {
      nextCatalog.hasBase = true;
      nextCatalog.baseRate = openDpe.baseRate;
    }
    if (!nextCatalog.hasHphc && openDpe.hasHphc) {
      nextCatalog.hasHphc = true;
      nextCatalog.hpRate = openDpe.hpRate;
      nextCatalog.hcRate = openDpe.hcRate;
    }
  }
  nextTempo.ready = nextTempo.today != tariff::TempoColor::Unknown;
  if (epochUtc != 0) {
    nextTempo.fetchedAtEpoch = epochUtc;
    if (nextCatalog.hasBase || nextCatalog.hasHphc || nextCatalog.hasTempo) {
      nextCatalog.fetchedAtEpoch = epochUtc;
    }
  }
  nextCatalog.stale = tariff::TariffEffectiveDate::isOlderThan(
      nextCatalog.effectiveFrom, tariff::TariffEffectiveDate::kOfficialIso);
  tempo_ = nextTempo;
  catalog_ = nextCatalog;
}

bool TariffHubService::fetchCalendrier(uint32_t epochUtc, tariff::TempoStatus& tempo,
                                       tariff::TariffCatalogRates& catalog) {
  char url[128] = {};
  body_[0] = '\0';
  tariff::buildHttpsUrl(url, sizeof(url), "www.calendrier-tempo.fr", "/api/today");
  if (!http_.getJson(url, body_, sizeof(body_))) {
    return false;
  }
  tariff::TempoColor today = tariff::TempoColor::Unknown;
  char todayDate[11] = {};
  if (!tariff::CalendrierTempoParser::parseDay(body_, today, todayDate, sizeof(todayDate))) {
    return false;
  }
  tempo.today = today;
  std::snprintf(tempo.todayDate, sizeof(tempo.todayDate), "%s", todayDate);
  std::snprintf(tempo.source, sizeof(tempo.source), "%s", "calendrier_tempo");

  tariff::TariffCatalogRates rates = {};
  if (tariff::CalendrierTempoParser::parseTarifs(body_, rates)) {
    tariff::mergeCatalogRates(catalog, rates);
  }

  tariff::buildHttpsUrl(url, sizeof(url), "www.calendrier-tempo.fr", "/api/tomorrow");
  if (http_.getJson(url, body_, sizeof(body_))) {
    tariff::TempoColor tomorrow = tariff::TempoColor::Unknown;
    char tomorrowDate[11] = {};
    if (tariff::CalendrierTempoParser::parseDay(body_, tomorrow, tomorrowDate, sizeof(tomorrowDate))) {
      tempo.tomorrow = tomorrow;
      std::snprintf(tempo.tomorrowDate, sizeof(tempo.tomorrowDate), "%s", tomorrowDate);
    }
  }

  tariff::buildHttpsUrl(url, sizeof(url), "www.calendrier-tempo.fr", "/api/remaining");
  if (http_.getJson(url, body_, sizeof(body_))) {
    tariff::CalendrierRemaining remaining = {};
    if (tariff::CalendrierTempoParser::parseRemaining(body_, remaining)) {
      tempo.remainingBlue = remaining.blue;
      tempo.remainingWhite = remaining.white;
      tempo.remainingRed = remaining.red;
    }
  }
  (void)epochUtc;
  return true;
}

bool TariffHubService::fetchApiCouleur(uint32_t epochUtc, tariff::TempoStatus& tempo) {
  char url[160] = {};
  body_[0] = '\0';
  tariff::buildHttpsUrl(url, sizeof(url), "www.api-couleur-tempo.fr", "/api/jourTempo/today");
  if (!http_.getJson(url, body_, sizeof(body_))) {
    return false;
  }
  tariff::TempoColor today = tariff::TempoColor::Unknown;
  char todayDate[11] = {};
  if (!tariff::ApiCouleurTempoParser::parseJour(body_, today, todayDate, sizeof(todayDate))) {
    return false;
  }
  tempo.today = today;
  std::snprintf(tempo.todayDate, sizeof(tempo.todayDate), "%s", todayDate);
  std::snprintf(tempo.source, sizeof(tempo.source), "%s", "api_couleur_tempo");

  tariff::buildHttpsUrl(url, sizeof(url), "www.api-couleur-tempo.fr", "/api/jourTempo/tomorrow");
  if (http_.getJson(url, body_, sizeof(body_))) {
    tariff::TempoColor tomorrow = tariff::TempoColor::Unknown;
    char tomorrowDate[11] = {};
    if (tariff::ApiCouleurTempoParser::parseJour(body_, tomorrow, tomorrowDate,
                                                 sizeof(tomorrowDate))) {
      tempo.tomorrow = tomorrow;
      std::snprintf(tempo.tomorrowDate, sizeof(tempo.tomorrowDate), "%s", tomorrowDate);
    }
  }
  (void)epochUtc;
  return true;
}

bool TariffHubService::fetchOpenDpe(uint32_t epochUtc, tariff::TariffCatalogRates& catalog) {
  char url[160] = {};
  body_[0] = '\0';
  tariff::buildHttpsUrl(url, sizeof(url), "open-dpe.fr",
                        "/api/v1/electricity.php?tarif=EDF_bleu");
  if (!http_.getJson(url, body_, sizeof(body_))) {
    return false;
  }
  if (!tariff::OpenDpeTrvParser::parse(body_, powerKva_, catalog)) {
    return false;
  }
  (void)epochUtc;
  return true;
}

}  // namespace wattcycle::panel
