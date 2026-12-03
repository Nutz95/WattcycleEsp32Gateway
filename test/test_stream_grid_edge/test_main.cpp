#include <unity.h>

extern "C" void setUp(void) {}
extern "C" void tearDown(void) {}

#include "Home/StreamGridEdge.h"
#include "Storage/HistoryCsvColumn.h"

void test_discharge_above_ac_injects() {
  // batt −2000 (discharge), AC 500 → +1500 inject
  TEST_ASSERT_EQUAL_INT(1500, wattcycle::home::streamGridEdgeW(-2000, 500));
}

void test_ac_above_discharge_imports() {
  TEST_ASSERT_EQUAL_INT(-500, wattcycle::home::streamGridEdgeW(-400, 900));
}

void test_charge_imports_with_zero_ac() {
  TEST_ASSERT_EQUAL_INT(-800, wattcycle::home::streamGridEdgeW(800, 0));
}

void test_resolve_ac_out_prefers_consumption() {
  TEST_ASSERT_EQUAL_INT(420, wattcycle::home::resolveStreamAcOutW(420, 100));
}

void test_resolve_ac_out_falls_back_to_plugs() {
  TEST_ASSERT_EQUAL_INT(300, wattcycle::home::resolveStreamAcOutW(-1, 300));
}

void test_history_csv_v5_column_count() {
  TEST_ASSERT_EQUAL_INT(29, static_cast<int>(wattcycle::storage::HistoryCsvColumn::Count));
  TEST_ASSERT_EQUAL_INT(
      24, static_cast<int>(wattcycle::storage::HistoryCsvColumn::StreamOk));
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_discharge_above_ac_injects);
  RUN_TEST(test_ac_above_discharge_imports);
  RUN_TEST(test_charge_imports_with_zero_ac);
  RUN_TEST(test_resolve_ac_out_prefers_consumption);
  RUN_TEST(test_resolve_ac_out_falls_back_to_plugs);
  RUN_TEST(test_history_csv_v5_column_count);
  return UNITY_END();
}
