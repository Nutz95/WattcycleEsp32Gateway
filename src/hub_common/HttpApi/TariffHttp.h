#pragma once

#include "Auth/IAuthSessionService.h"
#include "Auth/IGuestAccess.h"
#include "Tariff/ITariffHub.h"

#include <WebServer.h>

namespace wattcycle::web {

/// Read/refresh routes for hub Tempo + TRV catalog. Wired from EspWebGateway.
class TariffHttp {
 public:
  TariffHttp(WebServer& server, auth::IAuthSessionService& sessions);

  void setHub(tariff::ITariffHub* hub);
  void setGuestAccess(auth::IGuestAccess* guest);
  void registerRoutes();

 private:
  void handleTempoGet();
  void handleCatalogGet();
  void handleRefreshPost();
  void applyPowerKvaArg();
  bool allowTempoRead();
  bool requireSignedIn();

  WebServer& server_;
  auth::IAuthSessionService& sessions_;
  auth::IGuestAccess* guest_ = nullptr;
  tariff::ITariffHub* hub_ = nullptr;
};

}  // namespace wattcycle::web
