#include "Display/P4TempoOverviewCard.h"

#include "Display/P4OverviewStyle.h"
#include "Display/P4TempoColorInk.h"

#include <cstdio>

namespace wattcycle::display {

void P4TempoOverviewCard::mount(lv_obj_t* parent) {
  card_ = makeCard(parent, kPortX, kSolarY, kPortW, kSmokeH);
  const lv_coord_t border = lv_obj_get_style_border_width(card_, 0);
  const lv_coord_t innerW = lv_obj_get_style_width(card_, 0) - (2 * border);
  stampTitle(card_, "Tempo", 8, innerW);

  todayLed_ = lv_obj_create(card_);
  lv_obj_set_size(todayLed_, 12, 12);
  lv_obj_set_style_radius(todayLed_, LV_RADIUS_CIRCLE, 0);
  lv_obj_set_style_bg_opa(todayLed_, LV_OPA_COVER, 0);
  lv_obj_set_style_bg_color(todayLed_, lv_color_hex(kMuted), 0);
  lv_obj_set_style_border_width(todayLed_, 0, 0);
  lv_obj_set_style_pad_all(todayLed_, 0, 0);
  lv_obj_clear_flag(todayLed_, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_align(todayLed_, LV_ALIGN_TOP_RIGHT, -8, 8);

  tomorrowLed_ = lv_obj_create(card_);
  lv_obj_set_size(tomorrowLed_, 12, 12);
  lv_obj_set_style_radius(tomorrowLed_, LV_RADIUS_CIRCLE, 0);
  lv_obj_set_style_bg_opa(tomorrowLed_, LV_OPA_COVER, 0);
  lv_obj_set_style_bg_color(tomorrowLed_, lv_color_hex(kMuted), 0);
  lv_obj_set_style_border_width(tomorrowLed_, 0, 0);
  lv_obj_set_style_pad_all(tomorrowLed_, 0, 0);
  lv_obj_clear_flag(tomorrowLed_, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_align(tomorrowLed_, LV_ALIGN_TOP_RIGHT, -8, 26);

  status_ = makeValueLabel(card_);
  lv_obj_set_width(status_, innerW);
  lv_obj_set_style_text_align(status_, LV_TEXT_ALIGN_CENTER, 0);
  lv_label_set_text(status_, "J ? / J+1 ?");
  lv_obj_align(status_, LV_ALIGN_BOTTOM_MID, 0, -8);
}

void P4TempoOverviewCard::apply(const P4TempoFields& tempo) {
  if (card_ == nullptr || todayLed_ == nullptr || tomorrowLed_ == nullptr || status_ == nullptr) {
    return;
  }
  lv_obj_set_style_bg_color(todayLed_, lv_color_hex(p4TempoColorInk(tempo.today)), 0);
  lv_obj_set_style_bg_color(tomorrowLed_, lv_color_hex(p4TempoColorInk(tempo.tomorrow)), 0);
  char line[40] = {};
  std::snprintf(line, sizeof(line), "J %s / J+1 %s", p4TempoShortFr(tempo.today),
                p4TempoShortFr(tempo.tomorrow));
  lv_label_set_text(status_, line);
}

}  // namespace wattcycle::display
