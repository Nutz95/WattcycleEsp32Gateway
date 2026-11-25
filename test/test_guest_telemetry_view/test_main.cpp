#include <unity.h>

extern "C" void setUp(void) {}
extern "C" void tearDown(void) {}

#include <cstdio>

#include "Auth/IGuestAccess.h"
#include "Telemetry/GuestTelemetryView.h"
#include "Telemetry/InMemoryTelemetryStore.h"

using wattcycle::auth::IGuestAccess;
using wattcycle::telemetry::GuestTelemetryView;
using wattcycle::telemetry::InMemoryTelemetryStore;
using wattcycle::telemetry::SmartMeterBridgeTelemetry;

namespace {

void seedSmartMeter(InMemoryTelemetryStore& store) {
  SmartMeterBridgeTelemetry sm;
  sm.linkFresh = true;
  sm.bleConnected = true;
  sm.powerValid = true;
  sm.energyValid = true;
  sm.espNowEncrypted = true;
  sm.bridgeEspValid = true;
  sm.gridPowerW = 420;
  sm.gridEnergyWh = 12000;
  sm.seq = 9;
  sm.telemetryCount = 3;
  std::snprintf(sm.lastError, sizeof(sm.lastError), "secret");
  sm.bridgeEsp.freeHeapBytes = 90000;
  store.updateSmartMeter(sm);
}

}  // namespace

void test_overview_alone_hides_smart_meter() {
  InMemoryTelemetryStore store;
  seedSmartMeter(store);
  GuestTelemetryView view(store, IGuestAccess::kTabOverview);
  const auto sm = view.smartMeter();
  TEST_ASSERT_FALSE(sm.linkFresh);
  TEST_ASSERT_EQUAL_INT16(0, sm.gridPowerW);
  TEST_ASSERT_EQUAL_UINT32(0, sm.gridEnergyWh);
}

void test_home_gets_brief_grid_only() {
  InMemoryTelemetryStore store;
  seedSmartMeter(store);
  GuestTelemetryView view(store, IGuestAccess::kTabHome);
  const auto sm = view.smartMeter();
  TEST_ASSERT_TRUE(sm.linkFresh);
  TEST_ASSERT_TRUE(sm.bleConnected);
  TEST_ASSERT_TRUE(sm.powerValid);
  TEST_ASSERT_TRUE(sm.espNowEncrypted);
  TEST_ASSERT_EQUAL_INT16(420, sm.gridPowerW);
  TEST_ASSERT_FALSE(sm.energyValid);
  TEST_ASSERT_EQUAL_UINT32(0, sm.gridEnergyWh);
  TEST_ASSERT_EQUAL_UINT32(0, sm.seq);
  TEST_ASSERT_EQUAL_STRING("", sm.lastError);
  TEST_ASSERT_FALSE(sm.bridgeEspValid);
}

void test_smartmeter_tab_gets_full_scrubbed() {
  InMemoryTelemetryStore store;
  seedSmartMeter(store);
  GuestTelemetryView view(store, IGuestAccess::kTabSmartMeter);
  const auto sm = view.smartMeter();
  TEST_ASSERT_TRUE(sm.linkFresh);
  TEST_ASSERT_TRUE(sm.energyValid);
  TEST_ASSERT_EQUAL_INT16(420, sm.gridPowerW);
  TEST_ASSERT_EQUAL_UINT32(12000, sm.gridEnergyWh);
  TEST_ASSERT_EQUAL_UINT32(9, sm.seq);
  TEST_ASSERT_EQUAL_STRING("", sm.lastError);
  TEST_ASSERT_FALSE(sm.bridgeEspValid);
}

void test_reports_alone_does_not_unlock_live_smart_meter() {
  InMemoryTelemetryStore store;
  seedSmartMeter(store);
  GuestTelemetryView view(store, IGuestAccess::kTabReports);
  const auto sm = view.smartMeter();
  TEST_ASSERT_FALSE(sm.linkFresh);
  TEST_ASSERT_EQUAL_INT16(0, sm.gridPowerW);
}

void test_home_gets_brief_ac5000() {
  InMemoryTelemetryStore store;
  wattcycle::telemetry::Ac5000Telemetry ac;
  ac.linkFresh = true;
  ac.meterValid = true;
  ac.socPercent = 55;
  ac.batteryPowerW = -300;
  ac.gridPowerW = 100;
  ac.pvPowerW = 200;
  ac.consumptionW = 400;
  std::snprintf(ac.lastError, sizeof(ac.lastError), "secret");
  store.updateAc5000(ac);

  GuestTelemetryView denied(store, IGuestAccess::kTabOverview);
  TEST_ASSERT_FALSE(denied.ac5000().linkFresh);
  TEST_ASSERT_EQUAL_INT16(0, denied.ac5000().batteryPowerW);

  GuestTelemetryView home(store, IGuestAccess::kTabHome);
  const auto brief = home.ac5000();
  TEST_ASSERT_TRUE(brief.linkFresh);
  TEST_ASSERT_TRUE(brief.meterValid);
  TEST_ASSERT_EQUAL_UINT8(55, brief.socPercent);
  TEST_ASSERT_EQUAL_INT16(-300, brief.batteryPowerW);
  TEST_ASSERT_EQUAL_INT16(0, brief.gridPowerW);
  TEST_ASSERT_EQUAL_STRING("", brief.lastError);

  GuestTelemetryView tab(store, IGuestAccess::kTabAc5000);
  const auto full = tab.ac5000();
  TEST_ASSERT_TRUE(full.linkFresh);
  TEST_ASSERT_EQUAL_INT16(100, full.gridPowerW);
  TEST_ASSERT_EQUAL_INT16(200, full.pvPowerW);
  TEST_ASSERT_EQUAL_STRING("", full.lastError);
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_overview_alone_hides_smart_meter);
  RUN_TEST(test_home_gets_brief_grid_only);
  RUN_TEST(test_smartmeter_tab_gets_full_scrubbed);
  RUN_TEST(test_reports_alone_does_not_unlock_live_smart_meter);
  RUN_TEST(test_home_gets_brief_ac5000);
  return UNITY_END();
}
