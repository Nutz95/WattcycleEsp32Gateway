#pragma once

#include "lvgl.h"

namespace wattcycle::display {

constexpr int kDetailRows = 12;

/// One text page: a root plus up to `kDetailRows` value labels.
struct P4TextPage {
  lv_obj_t* root = nullptr;
  lv_obj_t* values[kDetailRows] = {};
};

}  // namespace wattcycle::display
