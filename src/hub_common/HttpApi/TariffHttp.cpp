#include "HttpApi/TariffHttp.h"

#include "Auth/AuthTypes.h"
#include "HttpApi/HttpReadDecision.h"
#include "HttpApi/ShellyHttpSupport.h"
#include "Tariff/TariffEffectiveDate.h"
#include "Tariff/TempoColorCodec.h"

#include <cstdio>
#include <cstring>

namespace wattcycle::web {

TariffHttp::TariffHttp(WebServer& server, auth::IAuthSessionService& sessions)
    : server_(server), sessions_(sessions) {}

void TariffHttp::setHub(tariff::ITariffHub* hub) {
  hub_ = hub;
}

void TariffHttp::setGuestAccess(auth::IGuestAccess* guest) {
  guest_ = guest;
}

bool TariffHttp::requireSignedIn() {
  return ShellyHttpSupport::requireAuth(server_, sessions_);
}

HttpReadDecision TariffHttp::readDecision() {
  char token[auth::kSessionTokenHexLen + 1] = {};
  ShellyHttpSupport::collectSessionToken(server_, token, sizeof(token));
  return decideHttpRead(guest_, sessions_, token);
}

bool TariffHttp::allowTempoRead() {
  return readDecision().allowsTempoChipRead();
}

bool TariffHttp::allowReportsTariffRead() {
  return readDecision().allowsReportsRead();
}

void TariffHttp::handleTempoGet() {
  if (hub_ == nullptr) {
    ShellyHttpSupport::sendJson(server_, 404, "{\"error\":\"unavailable\"}");
    return;
  }
  if (!allowTempoRead()) {
    ShellyHttpSupport::sendJson(server_, 401, "{\"error\":\"unauthorized\"}");
    return;
  }
  const tariff::TempoStatus status = hub_->tempo();
  char json[384] = {};
  std::snprintf(
      json, sizeof(json),
      "{\"ready\":%s,\"today\":\"%s\",\"tomorrow\":\"%s\",\"todayDate\":\"%s\","
      "\"tomorrowDate\":\"%s\",\"remaining\":{\"blue\":%d,\"white\":%d,\"red\":%d},"
      "\"fetchedAt\":%lu,\"source\":\"%s\"}",
      status.ready ? "true" : "false", tariff::TempoColorCodec::toAscii(status.today),
      tariff::TempoColorCodec::toAscii(status.tomorrow), status.todayDate, status.tomorrowDate,
      status.remainingBlue, status.remainingWhite, status.remainingRed,
      static_cast<unsigned long>(status.fetchedAtEpoch), status.source);
  ShellyHttpSupport::sendJson(server_, 200, json);
}

void TariffHttp::applyPowerKvaArg() {
  if (!server_.hasArg("powerKva")) {
    return;
  }
  const int powerKva = server_.arg("powerKva").toInt();
  hub_->setPowerKva(powerKva);
}

void TariffHttp::handleCatalogGet() {
  if (hub_ == nullptr) {
    ShellyHttpSupport::sendJson(server_, 404, "{\"error\":\"unavailable\"}");
    return;
  }
  if (!allowReportsTariffRead()) {
    ShellyHttpSupport::sendJson(server_, 401, "{\"error\":\"unauthorized\"}");
    return;
  }
  // Read-only: powerKva query must not mutate hub state (guest / CSRF). Use refresh POST.
  const tariff::TariffCatalogRates rates = hub_->catalog();
  char json[900] = {};
  std::snprintf(
      json, sizeof(json),
      "{\"fetchedAt\":%lu,\"providerId\":\"%s\",\"effectiveFrom\":\"%s\","
      "\"minEffectiveFrom\":\"%s\",\"stale\":%s,\"powerKva\":%d,"
      "\"base\":{\"ok\":%s,\"rate\":%.4f,\"feePerMonth\":%.2f},"
      "\"hphc\":{\"ok\":%s,\"hp\":%.4f,\"hc\":%.4f,\"feePerMonth\":%.2f},"
      "\"tempo\":{\"ok\":%s,\"blue\":{\"hp\":%.4f,\"hc\":%.4f},"
      "\"white\":{\"hp\":%.4f,\"hc\":%.4f},\"red\":{\"hp\":%.4f,\"hc\":%.4f},"
      "\"feePerMonth\":%.2f}}",
      static_cast<unsigned long>(rates.fetchedAtEpoch), rates.providerId, rates.effectiveFrom,
      tariff::TariffEffectiveDate::kOfficialIso, rates.stale ? "true" : "false", rates.powerKva,
      rates.hasBase ? "true" : "false", static_cast<double>(rates.baseRate),
      static_cast<double>(rates.baseFeePerMonth), rates.hasHphc ? "true" : "false",
      static_cast<double>(rates.hpRate), static_cast<double>(rates.hcRate),
      static_cast<double>(rates.hphcFeePerMonth), rates.hasTempo ? "true" : "false",
      static_cast<double>(rates.tempoBlueHp), static_cast<double>(rates.tempoBlueHc),
      static_cast<double>(rates.tempoWhiteHp), static_cast<double>(rates.tempoWhiteHc),
      static_cast<double>(rates.tempoRedHp), static_cast<double>(rates.tempoRedHc),
      static_cast<double>(rates.tempoFeePerMonth));
  ShellyHttpSupport::sendJson(server_, 200, json);
}

void TariffHttp::handleCalendarGet() {
  if (hub_ == nullptr) {
    ShellyHttpSupport::sendJson(server_, 404, "{\"error\":\"unavailable\"}");
    return;
  }
  if (!allowReportsTariffRead()) {
    ShellyHttpSupport::sendJson(server_, 401, "{\"error\":\"unauthorized\"}");
    return;
  }
  size_t scratchCap = 0;
  char* scratch = hub_->jsonScratch(scratchCap);
  if (scratch == nullptr || scratchCap < 2) {
    ShellyHttpSupport::sendJson(server_, 500, "{\"error\":\"calendar_scratch\"}");
    return;
  }
  scratch[0] = '\0';
  if (!hub_->writeTempoCalendarJson(scratch, scratchCap)) {
    ShellyHttpSupport::sendJson(server_, 500, "{\"error\":\"calendar_encode\"}");
    return;
  }
  ShellyHttpSupport::sendJson(server_, 200, scratch);
}

void TariffHttp::handleRefreshPost() {
  if (hub_ == nullptr) {
    ShellyHttpSupport::sendJson(server_, 404, "{\"error\":\"unavailable\"}");
    return;
  }
  if (!requireSignedIn()) {
    return;
  }
  applyPowerKvaArg();
  hub_->requestRefresh();
  char json[48] = {};
  std::snprintf(json, sizeof(json), "{\"ok\":true,\"powerKva\":%d}", hub_->powerKva());
  ShellyHttpSupport::sendJson(server_, 200, json);
}

void TariffHttp::registerRoutes() {
  server_.on("/api/tempo", HTTP_GET, [this]() { handleTempoGet(); });
  server_.on("/api/tariff-catalog", HTTP_GET, [this]() { handleCatalogGet(); });
  server_.on("/api/tempo-calendar", HTTP_GET, [this]() { handleCalendarGet(); });
  server_.on("/api/tariff-refresh", HTTP_POST, [this]() { handleRefreshPost(); });
}

}  // namespace wattcycle::web
