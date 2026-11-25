#include "Display/P4HomeView.h"

#include <cmath>
#include <cstdio>

namespace wattcycle::display {
namespace {

constexpr int kHomeGridY = 70;
constexpr int kHomeLoadY = 260;
constexpr int kHomeLoadH = 100;
constexpr int kHomeLoadW = 132;
constexpr int kHomePlugListY = 400;
constexpr int kHomeEps = 3;

lv_obj_t* makeHomeRoot(lv_obj_t* parent) {
  lv_obj_t* root = lv_obj_create(parent);
  lv_obj_set_pos(root, 0, 0);
  lv_obj_set_size(root, 480, 800);
  lv_obj_set_style_bg_opa(root, LV_OPA_TRANSP, 0);
  lv_obj_set_style_border_width(root, 0, 0);
  lv_obj_set_style_pad_all(root, 0, 0);
  lv_obj_set_style_radius(root, 0, 0);
  lv_obj_clear_flag(root, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_clear_flag(root, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_add_flag(root, LV_OBJ_FLAG_HIDDEN);
  return root;
}

void setWattsLabel(lv_obj_t* label, bool active, int watts) {
  if (label == nullptr) {
    return;
  }
  if (!active) {
    lv_label_set_text(label, "-- W");
    lv_obj_set_style_text_color(label, lv_color_hex(kMuted), 0);
    return;
  }
  char line[16];
  std::snprintf(line, sizeof(line), "%d W", watts);
  lv_label_set_text(label, line);
  lv_obj_set_style_text_color(label, lv_color_hex(kAccent), 0);
}

void setWattsLabelLinked(lv_obj_t* label, bool linkUp, bool meterValid, int watts) {
  if (label == nullptr) {
    return;
  }
  if (!linkUp) {
    lv_label_set_text(label, "-- W");
    lv_obj_set_style_text_color(label, lv_color_hex(kDanger), 0);
    return;
  }
  if (!meterValid) {
    lv_label_set_text(label, "-- W");
    lv_obj_set_style_text_color(label, lv_color_hex(kMuted), 0);
    return;
  }
  setWattsLabel(label, true, watts);
}

void paintEdge(lv_obj_t* line, bool active) {
  if (line == nullptr) {
    return;
  }
  lv_obj_set_style_line_color(line, lv_color_hex(active ? kAccent : kIdleEdge), 0);
  lv_obj_set_style_line_opa(line, active ? LV_OPA_COVER : LV_OPA_50, 0);
}

}  // namespace

void P4HomeView::mountGrid(lv_obj_t* parent) {
  gridCard_ = makeCard(parent, 120, kHomeGridY, 240, 96);
  gridWatts_ = makeValueLabel(gridCard_);
  lv_obj_t* values[] = {gridWatts_};
  layoutCardText(gridCard_, "Grid (SM)", values, 1);
}

void P4HomeView::mountLoads(lv_obj_t* parent) {
  plugsCard_ = makeCard(parent, 24, kHomeLoadY, kHomeLoadW, kHomeLoadH);
  plugsWatts_ = makeValueLabel(plugsCard_);
  lv_obj_t* plugVals[] = {plugsWatts_};
  layoutCardText(plugsCard_, "Plugs", plugVals, 1);

  acCard_ = makeCard(parent, 174, kHomeLoadY, kHomeLoadW, kHomeLoadH);
  acWatts_ = makeValueLabel(acCard_);
  lv_obj_t* acVals[] = {acWatts_};
  layoutCardText(acCard_, "EF Stream", acVals, 1);

  otherCard_ = makeCard(parent, 324, kHomeLoadY, kHomeLoadW, kHomeLoadH);
  otherWatts_ = makeValueLabel(otherCard_);
  lv_obj_t* otherVals[] = {otherWatts_};
  layoutCardText(otherCard_, "Other", otherVals, 1);
}

void P4HomeView::mountPlugList(lv_obj_t* parent) {
  for (size_t i = 0; i < shelly::kMaxShellyPlugs; ++i) {
    plugRows_[i] = makeValueLabel(parent);
    lv_obj_set_pos(plugRows_[i], 28, kHomePlugListY + static_cast<int>(i) * 28);
    lv_obj_set_width(plugRows_[i], 424);
    lv_label_set_text(plugRows_[i], "");
    lv_obj_add_flag(plugRows_[i], LV_OBJ_FLAG_HIDDEN);
  }
}

void P4HomeView::mountEdges(lv_obj_t* parent) {
  const int gridMidX = 240;
  const int gridBottom = kHomeGridY + 96;
  const int loadTop = kHomeLoadY;
  const int loadMidY = kHomeLoadY + (kHomeLoadH / 2);

  edgeGridPlugsPts_[0] = {static_cast<lv_coord_t>(gridMidX), static_cast<lv_coord_t>(gridBottom + 4)};
  edgeGridPlugsPts_[1] = {static_cast<lv_coord_t>(24 + kHomeLoadW / 2),
                          static_cast<lv_coord_t>(loadTop - 4)};
  edgeGridPlugs_ = lv_line_create(parent);
  lv_line_set_points(edgeGridPlugs_, edgeGridPlugsPts_, 2);
  lv_obj_set_style_line_width(edgeGridPlugs_, 3, 0);

  edgeGridAcPts_[0] = {static_cast<lv_coord_t>(gridMidX), static_cast<lv_coord_t>(gridBottom + 4)};
  edgeGridAcPts_[1] = {static_cast<lv_coord_t>(174 + kHomeLoadW / 2),
                       static_cast<lv_coord_t>(loadTop - 4)};
  edgeGridAc_ = lv_line_create(parent);
  lv_line_set_points(edgeGridAc_, edgeGridAcPts_, 2);
  lv_obj_set_style_line_width(edgeGridAc_, 3, 0);

  edgeGridOtherPts_[0] = {static_cast<lv_coord_t>(gridMidX), static_cast<lv_coord_t>(gridBottom + 4)};
  edgeGridOtherPts_[1] = {static_cast<lv_coord_t>(324 + kHomeLoadW / 2),
                          static_cast<lv_coord_t>(loadTop - 4)};
  edgeGridOther_ = lv_line_create(parent);
  lv_line_set_points(edgeGridOther_, edgeGridOtherPts_, 2);
  lv_obj_set_style_line_width(edgeGridOther_, 3, 0);

  (void)loadMidY;
  paintEdge(edgeGridPlugs_, false);
  paintEdge(edgeGridAc_, false);
  paintEdge(edgeGridOther_, false);
}

void P4HomeView::mount(lv_obj_t* parent) {
  root_ = makeHomeRoot(parent);
  mountGrid(root_);
  mountLoads(root_);
  mountEdges(root_);
  mountPlugList(root_);
  lv_obj_t* hint = makeValueLabel(root_);
  lv_label_set_text(hint, "Other = grid - grid plugs - Stream W");
  lv_obj_set_width(hint, 440);
  lv_obj_set_style_text_align(hint, LV_TEXT_ALIGN_CENTER, 0);
  lv_obj_align(hint, LV_ALIGN_TOP_MID, 0, 680);
}

void P4HomeView::setVisible(bool visible) {
  if (root_ == nullptr) {
    return;
  }
  if (visible) {
    lv_obj_clear_flag(root_, LV_OBJ_FLAG_HIDDEN);
  } else {
    lv_obj_add_flag(root_, LV_OBJ_FLAG_HIDDEN);
  }
}

void P4HomeView::apply(const P4HomeFlow& flow) {
  setWattsLabel(gridWatts_, flow.gridValid, flow.gridW);
  paintFlowNode(gridCard_, flow.gridValid && std::fabs(static_cast<float>(flow.gridW)) > kHomeEps);
  setWattsLabel(plugsWatts_, flow.plugsActive || flow.plugCount > 0, flow.plugsW);
  paintFlowNode(plugsCard_, flow.plugsActive);
  // AC card shows Stream battery W when live; stream-AC plug sum is listed below.
  setWattsLabelLinked(acWatts_, flow.ac5000Link, flow.ac5000Valid, flow.ac5000W);
  paintRadio(acCard_, flow.ac5000Link ? P4Link::Up : P4Link::Down);
  setWattsLabel(otherWatts_, flow.gridValid, flow.otherW);
  paintFlowNode(otherCard_, flow.otherActive);

  paintEdge(edgeGridPlugs_, flow.plugsActive);
  paintEdge(edgeGridAc_, flow.ac5000Active);
  paintEdge(edgeGridOther_, flow.otherActive);

  for (size_t i = 0; i < shelly::kMaxShellyPlugs; ++i) {
    if (plugRows_[i] == nullptr) {
      continue;
    }
    if (i >= flow.plugCount) {
      lv_obj_add_flag(plugRows_[i], LV_OBJ_FLAG_HIDDEN);
      continue;
    }
    char line[56];
    const char* name = flow.plugNames[i][0] != '\0' ? flow.plugNames[i] : "plug";
    const char* feed = flow.plugStreamAc[i] ? "AC" : "G";
    if (!flow.plugOnline[i]) {
      std::snprintf(line, sizeof(line), "%s [%s] offline", name, feed);
      lv_obj_set_style_text_color(plugRows_[i], lv_color_hex(kDanger), 0);
    } else {
      std::snprintf(line, sizeof(line), "%s [%s] %d W", name, feed, flow.plugWatts[i]);
      lv_obj_set_style_text_color(plugRows_[i], lv_color_hex(kInk), 0);
    }
    lv_label_set_text(plugRows_[i], line);
    lv_obj_clear_flag(plugRows_[i], LV_OBJ_FLAG_HIDDEN);
  }
}

}  // namespace wattcycle::display
