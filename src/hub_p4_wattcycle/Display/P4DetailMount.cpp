#include "Display/P4DetailPages.h"

#include "Display/P4DetailPageRows.h"
#include "Display/P4DetailRow.h"
#include "Display/P4OverviewStyle.h"

#include <cstddef>
#include <cstdint>

namespace wattcycle::display {
namespace {

constexpr int kDetailRowTop = 12;
constexpr int kDetailRowStride = 76;
constexpr int kGatewayRowCount = 10;

void makeScrollable(lv_obj_t* root) {
  lv_obj_add_flag(root, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_set_scroll_dir(root, LV_DIR_VER);
}

void onResetTap(lv_event_t* event) {
  auto* pages = static_cast<P4DetailPages*>(lv_event_get_user_data(event));
  const auto command = static_cast<uint8_t>(
      reinterpret_cast<uintptr_t>(lv_obj_get_user_data(lv_event_get_target(event))));
  if (pages != nullptr) {
    pages->dispatchMeterCommand(command);
  }
}

void mountCommandButton(lv_obj_t* parent, int x, int y, const char* caption, uint8_t command,
                        P4DetailPages* pages) {
  lv_obj_t* button = lv_btn_create(parent);
  lv_obj_set_pos(button, x, y);
  lv_obj_set_size(button, 210, 52);
  lv_obj_set_style_bg_color(button, lv_color_hex(kCard), 0);
  lv_obj_set_user_data(button, reinterpret_cast<void*>(static_cast<uintptr_t>(command)));
  lv_obj_add_event_cb(button, onResetTap, LV_EVENT_CLICKED, pages);
  lv_obj_t* label = lv_label_create(button);
  lv_label_set_text(label, caption);
  lv_obj_set_style_text_font(label, &lv_font_montserrat_20, 0);
  lv_obj_clear_flag(label, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_center(label);
}

void onGuestTap(lv_event_t* event) {
  auto* pages = static_cast<P4DetailPages*>(lv_event_get_user_data(event));
  if (pages != nullptr) {
    pages->dispatchGuestToggle();
  }
}

void onResetLogin(lv_event_t* event) {
  auto* pages = static_cast<P4DetailPages*>(lv_event_get_user_data(event));
  if (pages != nullptr) {
    pages->dispatchReset();
  }
}

void mountAccountPage(P4TextPage& page, lv_obj_t* parent, P4DetailPages* pages) {
  page.root = makeDetailRoot(parent);
  lv_obj_t* hint = lv_label_create(page.root);
  lv_label_set_text(hint, "Reset login, then create a new one\nin the browser and confirm here.");
  lv_obj_set_width(hint, 448);
  lv_obj_set_style_text_font(hint, &lv_font_montserrat_20, 0);
  lv_obj_set_style_text_color(hint, lv_color_hex(kInk), 0);
  lv_obj_set_pos(hint, 16, 24);
  lv_obj_t* button = lv_btn_create(page.root);
  lv_obj_set_pos(button, 16, 140);
  lv_obj_set_size(button, 448, 52);
  lv_obj_set_style_bg_color(button, lv_color_hex(kCard), 0);
  lv_obj_add_event_cb(button, onResetLogin, LV_EVENT_CLICKED, pages);
  lv_obj_t* label = lv_label_create(button);
  lv_label_set_text(label, "Reset login");
  lv_obj_set_style_text_font(label, &lv_font_montserrat_20, 0);
  lv_obj_clear_flag(label, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_center(label);
}

void mountGuestButton(lv_obj_t* parent, P4DetailPages* pages) {
  lv_obj_t* button = lv_btn_create(parent);
  lv_obj_set_pos(button, 16, kDetailRowTop + (kGatewayRowCount * kDetailRowStride));
  lv_obj_set_size(button, 448, 52);
  lv_obj_set_style_bg_color(button, lv_color_hex(kCard), 0);
  lv_obj_add_event_cb(button, onGuestTap, LV_EVENT_CLICKED, pages);
  lv_obj_t* label = lv_label_create(button);
  lv_label_set_text(label, "Toggle guest");
  lv_obj_set_style_text_font(label, &lv_font_montserrat_20, 0);
  lv_obj_clear_flag(label, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_center(label);
}

void mountRows(P4TextPage& page, lv_obj_t* parent, const char* const* names, int count) {
  page.root = makeDetailRoot(parent);
  for (int index = 0; index < count && index < kDetailRows; ++index) {
    page.values[index] =
        makeLabeledRow(page.root, kDetailRowTop + (index * kDetailRowStride), names[index]);
  }
}

}  // namespace

void P4DetailPages::mount(lv_obj_t* parent) {
  static const char* packNames[] = {"SOC", "Voltage", "Current", "Power", "Capacity", "Health",
                                    "Link", "Security"};
  static const char* solarNames[] = {"Power", "Voltage", "Current", "Today Wh", "Today Ah", "Temp",
                                    "Link", "Security"};
  static const char* ecoNames[] = {"SOC", "Battery", "AC out", "DC out", "USB", "Link", "Security"};
  static const char* streamNames[] = {"SOC", "Battery", "UPS port", "PV", "Consumption", "AC-out plugs",
                                      "Link", "Modbus err"};
  static const char* tempNames[] = {"MOS", "PCB", "Probe 1", "Probe 2"};
  static const char* alertNames[] = {"Protection", "Fault", "Note"};
  static const char* gateNames[] = {"Hub MAC", "BMS peer", "EF Delta 3", "Solar peer", "SM peer",
                                    "Wi-Fi", "Guest", "EF Stream", "Stream W", "Stream err"};
  static const char* espNames[] = {"This MAC", "IP", "P4 heap", "P4 core 0", "P4 core 1",
                                  "P4 temp", "Uptime", "C6 heap", "SD card", "SD space"};
  static const char* linkNames[] = {"Wi-Fi", "Address", "BMS link", "BMS security", "Solar link",
                                    "Solar security", "EF Delta 3", "Delta 3 security",
                                    "SM link", "SM security", "EF Stream", "Stream note"};
  static const char* plugNames[] = {"Total W", "Plug 1", "Plug 2", "Plug 3", "Plug 4", "Plug 5",
                                    "Plug 6", "Plug 7", "Plug 8"};
  static const char* smokeNames[] = {"Status", "Smoke 1", "Smoke 2", "Smoke 3", "Smoke 4"};
  static_assert(sizeof(plugNames) / sizeof(plugNames[0]) ==
                    static_cast<size_t>(kPlugsRowCount),
                "plug row captions must match P4DetailPageRows");
  static_assert(sizeof(smokeNames) / sizeof(smokeNames[0]) ==
                    static_cast<size_t>(kSmokeRowCount),
                "smoke row captions must match P4DetailPageRows");
  mountRows(widgets_.wattcycle, parent, packNames, 8);
  mountRows(widgets_.solar, parent, solarNames, 8);
  mountCommandButton(widgets_.solar.root, 16, 620, "Reset Wh", 0x01, this);
  mountCommandButton(widgets_.solar.root, 242, 620, "Reset Ah", 0x02, this);
  makeScrollable(widgets_.solar.root);
  mountRows(widgets_.eco, parent, ecoNames, 7);
  mountRows(widgets_.ac5000, parent, streamNames, 8);
  makeScrollable(widgets_.ac5000.root);
  mountRows(widgets_.temps, parent, tempNames, 4);
  mountRows(widgets_.alerts, parent, alertNames, 3);
  static_assert(sizeof(gateNames) / sizeof(gateNames[0]) ==
                    static_cast<size_t>(kGatewayRowCount),
                "gateway row captions must match guest-button layout");
  mountRows(widgets_.gateway, parent, gateNames, kGatewayRowCount);
  mountGuestButton(widgets_.gateway.root, this);
  makeScrollable(widgets_.gateway.root);
  mountRows(widgets_.esp, parent, espNames, 10);
  mountAccountPage(widgets_.account, parent, this);
  mountRows(widgets_.plugs, parent, plugNames, 9);
  makeScrollable(widgets_.plugs.root);
  mountRows(widgets_.smoke, parent, smokeNames, 5);
  mountRows(widgets_.link, parent, linkNames, 12);
  makeScrollable(widgets_.link.root);
  makeScrollable(widgets_.esp.root);
  widgets_.cells.root = makeDetailRoot(parent);
  widgets_.cells.summary = makeLabeledRow(widgets_.cells.root, 12, "Span");
  for (int index = 0; index < kP4CellSlots; ++index) {
    makeCellSlot(widgets_.cells, index, 88 + (index * 58));
  }
}

}  // namespace wattcycle::display
