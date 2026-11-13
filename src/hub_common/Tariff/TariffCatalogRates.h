#pragma once

#include <cstdint>

namespace wattcycle::tariff {

/// TRV Tarif Bleu rates synced by the hub (EUR/kWh TTC + abo €/mois).
struct TariffCatalogRates {
  bool hasBase = false;
  bool hasHphc = false;
  bool hasTempo = false;
  float baseRate = 0.f;
  float hpRate = 0.f;
  float hcRate = 0.f;
  float baseFeePerMonth = 0.f;
  float hphcFeePerMonth = 0.f;
  float tempoFeePerMonth = 0.f;
  float tempoBlueHp = 0.f;
  float tempoBlueHc = 0.f;
  float tempoWhiteHp = 0.f;
  float tempoWhiteHc = 0.f;
  float tempoRedHp = 0.f;
  float tempoRedHc = 0.f;
  char effectiveFrom[11] = {};
  char providerId[32] = {};
  uint32_t fetchedAtEpoch = 0;
  /// Subscribed power (kVA) used for abo rows and Base energy tier.
  int powerKva = 0;
  /// True when effectiveFrom is missing or older than the firmware CRE floor.
  bool stale = false;
};

}  // namespace wattcycle::tariff
