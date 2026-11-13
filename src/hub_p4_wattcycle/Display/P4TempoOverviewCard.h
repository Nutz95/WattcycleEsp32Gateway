#pragma once

#include "Display/P4TempoFields.h"

#include "lvgl.h"

namespace wattcycle::display {

/// Compact overview Tempo colors (today / tomorrow).
class P4TempoOverviewCard {
 public:
  /// Build the card on the overview flow root.
  void mount(lv_obj_t* parent);
  /// Refresh today/tomorrow labels and LED tints.
  void apply(const P4TempoFields& tempo);

 private:
  lv_obj_t* card_ = nullptr;
  lv_obj_t* todayLed_ = nullptr;
  lv_obj_t* tomorrowLed_ = nullptr;
  lv_obj_t* status_ = nullptr;
};

}  // namespace wattcycle::display
