#include <unity.h>

#include "Meter/Spp/SppRecyclePolicy.h"

using xt369p::meter::SppRecycleKind;
using xt369p::meter::SppRecyclePolicy;

void test_soft_until_hard_threshold() {
  TEST_ASSERT_EQUAL(static_cast<int>(SppRecycleKind::Soft),
                    static_cast<int>(SppRecyclePolicy::kindForFailStreak(0)));
  TEST_ASSERT_EQUAL(static_cast<int>(SppRecycleKind::Soft),
                    static_cast<int>(SppRecyclePolicy::kindForFailStreak(1)));
  TEST_ASSERT_EQUAL(static_cast<int>(SppRecycleKind::Soft),
                    static_cast<int>(SppRecyclePolicy::kindForFailStreak(2)));
}

void test_hard_after_three_connect_fails() {
  TEST_ASSERT_EQUAL(static_cast<int>(SppRecycleKind::Hard),
                    static_cast<int>(SppRecyclePolicy::kindForFailStreak(3)));
  TEST_ASSERT_EQUAL(static_cast<int>(SppRecycleKind::Hard),
                    static_cast<int>(SppRecyclePolicy::kindForFailStreak(10)));
}

void setUp() {}
void tearDown() {}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_soft_until_hard_threshold);
  RUN_TEST(test_hard_after_three_connect_fails);
  return UNITY_END();
}
