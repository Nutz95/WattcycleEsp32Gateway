#include <unity.h>

extern "C" void setUp(void) {}
extern "C" void tearDown(void) {}

#include "MemorySolarDayPersist.h"
#include "Solar/NullSolarDayPersist.h"
#include "Solar/SolarDayTracker.h"

#include <ctime>

namespace {

// 2023-11-14 12:00:00 UTC
constexpr std::time_t kDayANoon = 1700000000;
// 2023-11-15 12:00:00 UTC
constexpr std::time_t kDayBNoon = 1700000000 + 86400;

}  // namespace

void test_same_day_delta() {
  wattcycle::solar::NullSolarDayPersist persist;
  wattcycle::solar::SolarDayTracker tracker(&persist);
  tracker.begin();
  auto first = tracker.onSample(kDayANoon, 10.0f, 0.20f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, first.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, first.capacityAhToday);
  auto second = tracker.onSample(kDayANoon + 3600, 12.5f, 0.29f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 2.5f, second.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.09f, second.capacityAhToday);
}

void test_utc_rollover_resets_today() {
  wattcycle::solar::NullSolarDayPersist persist;
  wattcycle::solar::SolarDayTracker tracker(&persist);
  tracker.begin();
  tracker.onSample(kDayANoon, 10.0f, 0.20f);
  tracker.onSample(kDayANoon + 3600, 15.0f, 0.40f);
  auto nextDay = tracker.onSample(kDayBNoon, 15.2f, 0.41f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, nextDay.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, nextDay.capacityAhToday);
  auto later = tracker.onSample(kDayBNoon + 1800, 16.0f, 0.45f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.8f, later.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.04f, later.capacityAhToday);
}

void test_counter_drop_rebaselines() {
  wattcycle::solar::NullSolarDayPersist persist;
  wattcycle::solar::SolarDayTracker tracker(&persist);
  tracker.begin();
  tracker.onSample(kDayANoon, 10.0f, 0.20f);
  tracker.onSample(kDayANoon + 60, 12.0f, 0.30f);
  auto afterReset = tracker.onSample(kDayANoon + 120, 0.1f, 0.01f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, afterReset.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, afterReset.capacityAhToday);
  auto grew = tracker.onSample(kDayANoon + 180, 0.4f, 0.03f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.3f, grew.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.02f, grew.capacityAhToday);
}

void test_persist_reload() {
  wattcycle::solar::MemorySolarDayPersist persist;
  {
    wattcycle::solar::SolarDayTracker tracker(&persist);
    tracker.begin();
    tracker.onSample(kDayANoon, 10.0f, 0.20f);
    tracker.onSample(kDayANoon + 60, 11.0f, 0.25f);
  }
  wattcycle::solar::SolarDayTracker restored(&persist);
  restored.begin();
  auto sample = restored.onSample(kDayANoon + 120, 12.0f, 0.30f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 2.0f, sample.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.10f, sample.capacityAhToday);
  TEST_ASSERT_TRUE(persist.saves() >= 1u);
}

void test_gap_across_midnight() {
  wattcycle::solar::NullSolarDayPersist persist;
  wattcycle::solar::SolarDayTracker tracker(&persist);
  tracker.begin();
  tracker.onSample(kDayANoon, 8.0f, 0.10f);
  auto firstAfterGap = tracker.onSample(kDayBNoon + 7200, 9.5f, 0.18f);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, firstAfterGap.energyWhToday);
  TEST_ASSERT_FLOAT_WITHIN(0.001f, 0.0f, firstAfterGap.capacityAhToday);
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_same_day_delta);
  RUN_TEST(test_utc_rollover_resets_today);
  RUN_TEST(test_counter_drop_rebaselines);
  RUN_TEST(test_persist_reload);
  RUN_TEST(test_gap_across_midnight);
  return UNITY_END();
}
