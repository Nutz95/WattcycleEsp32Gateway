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

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_overview_alone_hides_smart_meter);
  RUN_TEST(test_home_gets_brief_grid_only);
  RUN_TEST(test_smartmeter_tab_gets_full_scrubbed);
  RUN_TEST(test_reports_alone_does_not_unlock_live_smart_meter);
  return UNITY_END();
}
