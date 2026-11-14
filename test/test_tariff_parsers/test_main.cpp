#include <unity.h>

extern "C" void setUp(void) {}
extern "C" void tearDown(void) {}

#include "Tariff/ApiCouleurTempoParser.h"
#include "Tariff/CalendrierHistoryParser.h"
#include "Tariff/CalendrierPredictionsParser.h"
#include "Tariff/CalendrierTempoParser.h"
#include "Tariff/OpenDpeTrvParser.h"
#include "Tariff/TariffEffectiveDate.h"
#include "Tariff/TempoColorCodec.h"
#include "Tariff/TempoDayStore.h"
#include "Tariff/TrvBleuOfficialRates.h"

void test_tempo_color_codec() {
  TEST_ASSERT_EQUAL(static_cast<int>(wattcycle::tariff::TempoColor::Blue),
                    static_cast<int>(wattcycle::tariff::TempoColorCodec::fromCode(1)));
  TEST_ASSERT_EQUAL(static_cast<int>(wattcycle::tariff::TempoColor::Red),
                    static_cast<int>(wattcycle::tariff::TempoColorCodec::fromLabel("ROUGE")));
  TEST_ASSERT_EQUAL_STRING("white",
                           wattcycle::tariff::TempoColorCodec::toAscii(
                               wattcycle::tariff::TempoColor::White));
}

void test_calendrier_day_and_tarifs() {
  const char* json =
      "{\"status\":\"ok\",\"date\":\"2026-11-13\",\"couleur\":\"BLEU\",\"code\":1,"
      "\"tarifs\":{\"date_effet\":\"2026-08-01\",\"couleurs\":{"
      "\"BLEU\":{\"hp\":0.1654,\"hc\":0.1356},"
      "\"BLANC\":{\"hp\":0.1921,\"hc\":0.1536},"
      "\"ROUGE\":{\"hp\":0.7295,\"hc\":0.1615}}}}";
  wattcycle::tariff::TempoColor color = wattcycle::tariff::TempoColor::Unknown;
  char date[11] = {};
  TEST_ASSERT_TRUE(wattcycle::tariff::CalendrierTempoParser::parseDay(json, color, date, sizeof(date)));
  TEST_ASSERT_EQUAL(static_cast<int>(wattcycle::tariff::TempoColor::Blue), static_cast<int>(color));
  TEST_ASSERT_EQUAL_STRING("2026-11-13", date);
  wattcycle::tariff::TariffCatalogRates rates = {};
  TEST_ASSERT_TRUE(wattcycle::tariff::CalendrierTempoParser::parseTarifs(json, rates));
  TEST_ASSERT_TRUE(rates.hasTempo);
  TEST_ASSERT_EQUAL_STRING("2026-08-01", rates.effectiveFrom);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.1654f, rates.tempoBlueHp);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.7295f, rates.tempoRedHp);
}

void test_api_couleur_jour() {
  const char* json =
      "{\"dateJour\":\"2026-11-14\",\"codeJour\":3,\"periode\":\"2026-2027\",\"libCouleur\":\"Rouge\"}";
  wattcycle::tariff::TempoColor color = wattcycle::tariff::TempoColor::Unknown;
  char date[11] = {};
  TEST_ASSERT_TRUE(wattcycle::tariff::ApiCouleurTempoParser::parseJour(json, color, date, sizeof(date)));
  TEST_ASSERT_EQUAL(static_cast<int>(wattcycle::tariff::TempoColor::Red), static_cast<int>(color));
  TEST_ASSERT_EQUAL_STRING("2026-11-14", date);
}

void test_effective_date_normalize_and_floor() {
  char iso[11] = {};
  TEST_ASSERT_TRUE(wattcycle::tariff::TariffEffectiveDate::normalize("01/02/2025", iso, sizeof(iso)));
  TEST_ASSERT_EQUAL_STRING("2025-02-01", iso);
  TEST_ASSERT_TRUE(wattcycle::tariff::TariffEffectiveDate::normalize("2026-08-01", iso, sizeof(iso)));
  TEST_ASSERT_EQUAL_STRING("2026-08-01", iso);
  TEST_ASSERT_TRUE(wattcycle::tariff::TariffEffectiveDate::isOlderThan(
      "2025-02-01", wattcycle::tariff::TariffEffectiveDate::kOfficialIso));
  TEST_ASSERT_FALSE(wattcycle::tariff::TariffEffectiveDate::isOlderThan(
      "2026-08-01", wattcycle::tariff::TariffEffectiveDate::kOfficialIso));
  TEST_ASSERT_TRUE(wattcycle::tariff::TariffEffectiveDate::isOlderThan(
      "", wattcycle::tariff::TariffEffectiveDate::kOfficialIso));
}

void test_open_dpe_rejects_stale_grid() {
  const char* json =
      "{\"date_tarif\":\"01/02/2025\",\"options\":{"
      "\"base\":{\"abonnement\":{\"puissance_kVA\":{\"9\":17.27}},\"prix_kWh\":0.2016},"
      "\"heures_creuses\":{\"abonnement\":{\"puissance_kVA\":{\"9\":18.01}},"
      "\"prix_kWh\":{\"HC\":0.1696,\"HP\":0.2146}}}}";
  wattcycle::tariff::TariffCatalogRates rates = {};
  TEST_ASSERT_FALSE(wattcycle::tariff::OpenDpeTrvParser::parse(json, 9, rates));
}

void test_open_dpe_accepts_current_grid() {
  const char* json =
      "{\"date_tarif\":\"01/08/2026\",\"options\":{"
      "\"base\":{\"abonnement\":{\"puissance_kVA\":{\"9\":20.84}},\"prix_kWh\":0.1952},"
      "\"heures_creuses\":{\"abonnement\":{\"puissance_kVA\":{\"9\":19.88}},"
      "\"prix_kWh\":{\"HC\":0.1589,\"HP\":0.2142}},"
      "\"tempo\":{\"abonnement\":{\"puissance_kVA\":{\"9\":19.70}},"
      "\"prix_kWh\":{\"bleu\":{\"HC\":0.1356,\"HP\":0.1654},"
      "\"blanc\":{\"HC\":0.1536,\"HP\":0.1921},"
      "\"rouge\":{\"HC\":0.1615,\"HP\":0.7295}}}}}";
  wattcycle::tariff::TariffCatalogRates rates = {};
  TEST_ASSERT_TRUE(wattcycle::tariff::OpenDpeTrvParser::parse(json, 9, rates));
  TEST_ASSERT_TRUE(rates.hasBase);
  TEST_ASSERT_TRUE(rates.hasHphc);
  TEST_ASSERT_TRUE(rates.hasTempo);
  TEST_ASSERT_EQUAL_STRING("2026-08-01", rates.effectiveFrom);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.1952f, rates.baseRate);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.2142f, rates.hpRate);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.1589f, rates.hcRate);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.1654f, rates.tempoBlueHp);
  TEST_ASSERT_FLOAT_WITHIN(0.01f, 20.84f, rates.baseFeePerMonth);
}

void test_official_trv_aug_2026() {
  wattcycle::tariff::TariffCatalogRates rates = {};
  TEST_ASSERT_TRUE(wattcycle::tariff::TrvBleuOfficialRates::fill(9, rates));
  TEST_ASSERT_TRUE(rates.hasHphc);
  TEST_ASSERT_FALSE(rates.stale);
  TEST_ASSERT_EQUAL(9, rates.powerKva);
  TEST_ASSERT_EQUAL_STRING(wattcycle::tariff::TariffEffectiveDate::kOfficialIso, rates.effectiveFrom);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.1985f, rates.baseRate);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.2142f, rates.hpRate);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.1589f, rates.hcRate);
  TEST_ASSERT_FLOAT_WITHIN(0.01f, 19.88f, rates.hphcFeePerMonth);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.1654f, rates.tempoBlueHp);
  TEST_ASSERT_FLOAT_WITHIN(0.01f, 19.70f, rates.tempoFeePerMonth);
}

void test_official_trv_6_kva() {
  wattcycle::tariff::TariffCatalogRates rates = {};
  TEST_ASSERT_TRUE(wattcycle::tariff::TrvBleuOfficialRates::fill(6, rates));
  TEST_ASSERT_EQUAL(6, rates.powerKva);
  TEST_ASSERT_FLOAT_WITHIN(0.0001f, 0.2001f, rates.baseRate);
  TEST_ASSERT_FLOAT_WITHIN(0.01f, 15.86f, rates.baseFeePerMonth);
  TEST_ASSERT_FLOAT_WITHIN(0.01f, 15.86f, rates.hphcFeePerMonth);
  TEST_ASSERT_FLOAT_WITHIN(0.01f, 15.80f, rates.tempoFeePerMonth);
}

void test_calendrier_history_backfill() {
  const char* json =
      "{\"status\":\"ok\",\"history\":["
      "{\"date\":\"2025-11-13\",\"couleur_reelle\":\"ROUGE\"},"
      "{\"date\":\"2026-11-13\",\"couleur_reelle\":\"BLEU\"}]}";
  wattcycle::tariff::TempoDayStore store;
  TEST_ASSERT_TRUE(wattcycle::tariff::CalendrierHistoryParser::parse(json, store));
  TEST_ASSERT_EQUAL(2, static_cast<int>(store.size()));
  wattcycle::tariff::TempoDayEntry row = {};
  TEST_ASSERT_TRUE(store.find(20251113, row));
  TEST_ASSERT_EQUAL(static_cast<int>(wattcycle::tariff::TempoColor::Red), static_cast<int>(row.color));
  TEST_ASSERT_FALSE(row.predicted);
  TEST_ASSERT_TRUE(store.find(20261113, row));
  TEST_ASSERT_EQUAL(static_cast<int>(wattcycle::tariff::TempoColor::Blue), static_cast<int>(row.color));
}

void test_calendrier_predictions_confirmed_vs_predicted() {
  const char* json =
      "{\"status\":\"ok\",\"predictions\":["
      "{\"date\":\"2026-11-13\",\"couleur_predite\":\"BLEU\",\"confirmed\":true},"
      "{\"date\":\"2026-11-20\",\"couleur_predite\":\"BLANC\",\"confirmed\":false}]}";
  wattcycle::tariff::TempoDayStore store;
  TEST_ASSERT_TRUE(wattcycle::tariff::CalendrierPredictionsParser::parse(json, store));
  wattcycle::tariff::TempoDayEntry row = {};
  TEST_ASSERT_TRUE(store.find(20261113, row));
  TEST_ASSERT_FALSE(row.predicted);
  TEST_ASSERT_TRUE(store.find(20261120, row));
  TEST_ASSERT_TRUE(row.predicted);
  TEST_ASSERT_EQUAL(static_cast<int>(wattcycle::tariff::TempoColor::White),
                    static_cast<int>(row.color));
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_tempo_color_codec);
  RUN_TEST(test_calendrier_day_and_tarifs);
  RUN_TEST(test_api_couleur_jour);
  RUN_TEST(test_effective_date_normalize_and_floor);
  RUN_TEST(test_open_dpe_rejects_stale_grid);
  RUN_TEST(test_open_dpe_accepts_current_grid);
  RUN_TEST(test_official_trv_aug_2026);
  RUN_TEST(test_official_trv_6_kva);
  RUN_TEST(test_calendrier_history_backfill);
  RUN_TEST(test_calendrier_predictions_confirmed_vs_predicted);
  return UNITY_END();
}
