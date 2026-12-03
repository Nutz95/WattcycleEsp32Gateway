#include "Display/P4HomeView.h"

#include "Display/HubPage.h"

#include <cmath>
#include <cstdio>

namespace wattcycle::display {
namespace {

constexpr int kHomeGridY = 56;
constexpr int kHomeLoadY = 200;
constexpr int kHomeLoadH = 92;
constexpr int kHomeAcH = 120;
constexpr int kHomeLoadW = 132;
constexpr int kHomeChipY = 360;
constexpr int kHomeChipH = 40;
constexpr int kHomeChipGap = 6;
constexpr int kHomeEps = 1;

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

void onHomeCardTap(lv_event_t* event) {
  auto* nav = static_cast<IHubPageNavigator*>(lv_event_get_user_data(event));
  const auto page = reinterpret_cast<uintptr_t>(lv_obj_get_user_data(lv_event_get_target(event)));
  if (nav != nullptr) {
    nav->showPage(static_cast<uint8_t>(page));
  }
}

void armCard(IHubPageNavigator* navigator, lv_obj_t* card, HubPage page) {
  if (navigator == nullptr || card == nullptr) {
    return;
  }
  lv_obj_add_flag(card, LV_OBJ_FLAG_CLICKABLE);
  const uint32_t children = lv_obj_get_child_cnt(card);
  for (uint32_t child = 0; child < children; ++child) {
    lv_obj_clear_flag(lv_obj_get_child(card, child), LV_OBJ_FLAG_CLICKABLE);
  }
  lv_obj_set_user_data(card, reinterpret_cast<void*>(static_cast<uintptr_t>(page)));
  lv_obj_add_event_cb(card, onHomeCardTap, LV_EVENT_CLICKED, navigator);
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

void setSignedLine(lv_obj_t* label, bool valid, const char* prefix, int watts) {
  if (label == nullptr) {
    return;
  }
  char line[28];
  if (!valid) {
    std::snprintf(line, sizeof(line), "%s -- W", prefix);
    lv_label_set_text(label, line);
    lv_obj_set_style_text_color(label, lv_color_hex(kMuted), 0);
    return;
  }
  std::snprintf(line, sizeof(line), "%s %+d W", prefix, watts);
  lv_label_set_text(label, line);
  lv_obj_set_style_text_color(label, lv_color_hex(watts < 0 ? kDanger : kAccent), 0);
}

void paintEdge(lv_obj_t* line, bool /*active*/) {
  if (line == nullptr) {
    return;
  }
  // Bureau style: muted spine always; beads alone show flow.
  lv_obj_set_style_line_color(line, lv_color_hex(kIdleEdge), 0);
  lv_obj_set_style_line_opa(line, LV_OPA_COVER, 0);
}

void runPair(P4EnergyDash* pair, int x1, int y1, int x2, int y2, bool active) {
  runEnergyDash(pair[0], x1, y1, x2, y2, active, 0);
  runEnergyDash(pair[1], x1, y1, x2, y2, active, 700);
}

lv_obj_t* makeLine(lv_obj_t* parent, lv_point_t* pts) {
  lv_obj_t* line = lv_line_create(parent);
  lv_line_set_points(line, pts, 2);
  lv_obj_set_style_line_width(line, 2, 0);
  lv_obj_set_style_line_rounded(line, true, 0);
  return line;
}

void styleChipLabel(lv_obj_t* label, int width) {
  lv_obj_set_width(label, width);
  lv_obj_set_style_text_align(label, LV_TEXT_ALIGN_CENTER, 0);
  lv_label_set_long_mode(label, LV_LABEL_LONG_CLIP);
  lv_obj_align(label, LV_ALIGN_CENTER, 0, 0);
}

}  // namespace

void P4HomeView::mountGrid(lv_obj_t* parent) {
  gridCard_ = makeCard(parent, 120, kHomeGridY, 240, 88);
  gridWatts_ = makeValueLabel(gridCard_);
  lv_obj_t* values[] = {gridWatts_};
  layoutCardText(gridCard_, "Grid (SM)", values, 1);
}

void P4HomeView::mountLoads(lv_obj_t* parent) {
  plugsCard_ = makeCard(parent, 24, kHomeLoadY, kHomeLoadW, kHomeLoadH);
  plugsWatts_ = makeValueLabel(plugsCard_);
  lv_obj_t* plugVals[] = {plugsWatts_};
  layoutCardText(plugsCard_, "Grid plugs", plugVals, 1);
  armCard(navigator_, plugsCard_, HubPage::Plugs);

  acCard_ = makeCard(parent, 174, kHomeLoadY, kHomeLoadW, kHomeAcH);
  acSoc_ = makeValueLabel(acCard_);
  acBatt_ = makeValueLabel(acCard_);
  acPlugsWatts_ = makeValueLabel(acCard_);
  lv_obj_t* acVals[] = {acSoc_, acBatt_, acPlugsWatts_};
  layoutCardText(acCard_, "EF Stream", acVals, 3);
  armCard(navigator_, acCard_, HubPage::Ac5000);

  otherCard_ = makeCard(parent, 324, kHomeLoadY, kHomeLoadW, kHomeLoadH);
  otherWatts_ = makeValueLabel(otherCard_);
  lv_obj_t* otherVals[] = {otherWatts_};
  layoutCardText(otherCard_, "Other", otherVals, 1);
}

void P4HomeView::mountChips(lv_obj_t* parent) {
  for (uint8_t i = 0; i < kHomeChipSlots; ++i) {
    const int y = kHomeChipY + static_cast<int>(i) * (kHomeChipH + kHomeChipGap);
    gridChipCards_[i] = makeCard(parent, 24, y, kHomeLoadW, kHomeChipH);
    gridChipLabels_[i] = makeValueLabel(gridChipCards_[i]);
    styleChipLabel(gridChipLabels_[i], kHomeLoadW - 12);
    lv_obj_add_flag(gridChipCards_[i], LV_OBJ_FLAG_HIDDEN);

    streamChipCards_[i] = makeCard(parent, 174, y, kHomeLoadW, kHomeChipH);
    streamChipLabels_[i] = makeValueLabel(streamChipCards_[i]);
    styleChipLabel(streamChipLabels_[i], kHomeLoadW - 12);
    lv_obj_add_flag(streamChipCards_[i], LV_OBJ_FLAG_HIDDEN);
  }
}

void P4HomeView::mountEdges(lv_obj_t* parent) {
  const int gridMidX = 240;
  const int gridBottom = kHomeGridY + 88;
  const int loadTop = kHomeLoadY;
  const int acBottom = kHomeLoadY + kHomeAcH;

  edgeGridPlugsPts_[0] = {static_cast<lv_coord_t>(gridMidX), static_cast<lv_coord_t>(gridBottom + 2)};
  edgeGridPlugsPts_[1] = {static_cast<lv_coord_t>(24 + kHomeLoadW / 2),
                          static_cast<lv_coord_t>(loadTop - 2)};
  edgeGridPlugs_ = makeLine(parent, edgeGridPlugsPts_);

  edgeGridAcPts_[0] = {static_cast<lv_coord_t>(gridMidX), static_cast<lv_coord_t>(gridBottom + 2)};
  edgeGridAcPts_[1] = {static_cast<lv_coord_t>(174 + kHomeLoadW / 2),
                       static_cast<lv_coord_t>(loadTop - 2)};
  edgeGridAc_ = makeLine(parent, edgeGridAcPts_);
  edgeGridAcWatts_ = makeValueLabel(parent);
  lv_obj_set_width(edgeGridAcWatts_, 88);
  lv_obj_set_style_text_align(edgeGridAcWatts_, LV_TEXT_ALIGN_CENTER, 0);
  lv_obj_set_pos(edgeGridAcWatts_, gridMidX - 8, (gridBottom + loadTop) / 2 - 10);

  edgeGridOtherPts_[0] = {static_cast<lv_coord_t>(gridMidX), static_cast<lv_coord_t>(gridBottom + 2)};
  edgeGridOtherPts_[1] = {static_cast<lv_coord_t>(324 + kHomeLoadW / 2),
                          static_cast<lv_coord_t>(loadTop - 2)};
  edgeGridOther_ = makeLine(parent, edgeGridOtherPts_);

  edgePlugsChipsPts_[0] = {static_cast<lv_coord_t>(24 + kHomeLoadW / 2),
                           static_cast<lv_coord_t>(kHomeLoadY + kHomeLoadH + 2)};
  edgePlugsChipsPts_[1] = {static_cast<lv_coord_t>(24 + kHomeLoadW / 2),
                           static_cast<lv_coord_t>(kHomeChipY - 2)};
  edgePlugsChips_ = makeLine(parent, edgePlugsChipsPts_);

  edgeStreamPlugsPts_[0] = {static_cast<lv_coord_t>(174 + kHomeLoadW / 2),
                            static_cast<lv_coord_t>(acBottom + 2)};
  edgeStreamPlugsPts_[1] = {static_cast<lv_coord_t>(174 + kHomeLoadW / 2),
                            static_cast<lv_coord_t>(kHomeChipY - 2)};
  edgeStreamPlugs_ = makeLine(parent, edgeStreamPlugsPts_);

  for (int i = 0; i < 2; ++i) {
    mountEnergyDash(dashPlugs_[i], parent);
    mountEnergyDash(dashAc_[i], parent);
    mountEnergyDash(dashOther_[i], parent);
    mountEnergyDash(dashPlugsChips_[i], parent);
    mountEnergyDash(dashStreamPlugs_[i], parent);
  }
  paintEdge(edgeGridPlugs_, false);
  paintEdge(edgeGridAc_, false);
  paintEdge(edgeGridOther_, false);
  paintEdge(edgePlugsChips_, false);
  paintEdge(edgeStreamPlugs_, false);
}

void P4HomeView::mount(lv_obj_t* parent, IHubPageNavigator* navigator) {
  navigator_ = navigator;
  root_ = makeHomeRoot(parent);
  mountGrid(root_);
  mountLoads(root_);
  mountEdges(root_);
  mountChips(root_);
  lv_obj_t* hint = makeValueLabel(root_);
  lv_label_set_text(hint, "Other = unmetered import (SM-plugs, min 0)  ·  tap Stream");
  lv_obj_set_width(hint, 448);
  lv_obj_set_style_text_align(hint, LV_TEXT_ALIGN_CENTER, 0);
  lv_obj_align(hint, LV_ALIGN_TOP_MID, 0, 720);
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

void P4HomeView::applyChips(const P4HomeFlow& flow) {
  uint8_t gridSlot = 0;
  uint8_t streamSlot = 0;
  for (uint8_t i = 0; i < flow.plugCount && i < shelly::kMaxShellyPlugs; ++i) {
    char line[40];
    const char* name = flow.plugNames[i][0] != '\0' ? flow.plugNames[i] : "plug";
    if (flow.plugStreamAc[i]) {
      if (streamSlot >= kHomeChipSlots) {
        continue;
      }
      if (!flow.plugOnline[i]) {
        std::snprintf(line, sizeof(line), "%s off", name);
        lv_obj_set_style_text_color(streamChipLabels_[streamSlot], lv_color_hex(kDanger), 0);
      } else {
        std::snprintf(line, sizeof(line), "%s %dW", name, flow.plugWatts[i]);
        lv_obj_set_style_text_color(streamChipLabels_[streamSlot], lv_color_hex(kAccent), 0);
      }
      lv_label_set_text(streamChipLabels_[streamSlot], line);
      styleChipLabel(streamChipLabels_[streamSlot], kHomeLoadW - 12);
      lv_obj_clear_flag(streamChipCards_[streamSlot], LV_OBJ_FLAG_HIDDEN);
      paintFlowNode(streamChipCards_[streamSlot], flow.plugOnline[i] && flow.plugWatts[i] > 0);
      ++streamSlot;
    } else {
      if (gridSlot >= kHomeChipSlots) {
        continue;
      }
      if (!flow.plugOnline[i]) {
        std::snprintf(line, sizeof(line), "%s off", name);
        lv_obj_set_style_text_color(gridChipLabels_[gridSlot], lv_color_hex(kDanger), 0);
      } else {
        std::snprintf(line, sizeof(line), "%s %dW", name, flow.plugWatts[i]);
        lv_obj_set_style_text_color(gridChipLabels_[gridSlot], lv_color_hex(kInk), 0);
      }
      lv_label_set_text(gridChipLabels_[gridSlot], line);
      styleChipLabel(gridChipLabels_[gridSlot], kHomeLoadW - 12);
      lv_obj_clear_flag(gridChipCards_[gridSlot], LV_OBJ_FLAG_HIDDEN);
      paintFlowNode(gridChipCards_[gridSlot], flow.plugOnline[i] && flow.plugWatts[i] > 0);
      ++gridSlot;
    }
  }
  for (uint8_t i = gridSlot; i < kHomeChipSlots; ++i) {
    lv_obj_add_flag(gridChipCards_[i], LV_OBJ_FLAG_HIDDEN);
  }
  for (uint8_t i = streamSlot; i < kHomeChipSlots; ++i) {
    lv_obj_add_flag(streamChipCards_[i], LV_OBJ_FLAG_HIDDEN);
  }
}

void P4HomeView::applyLanes(const P4HomeFlow& flow) {
  const int gridMidX = 240;
  const int gridBottom = kHomeGridY + 88;
  const int loadTop = kHomeLoadY;
  const int plugsX = 24 + kHomeLoadW / 2;
  const int acX = 174 + kHomeLoadW / 2;
  const int otherX = 324 + kHomeLoadW / 2;
  const int acBottom = kHomeLoadY + kHomeAcH;
  const int plugsBottom = kHomeLoadY + kHomeLoadH;
  bool hasGridChip = false;
  bool hasStreamChip = false;
  for (uint8_t i = 0; i < flow.plugCount && i < shelly::kMaxShellyPlugs; ++i) {
    if (flow.plugStreamAc[i]) {
      hasStreamChip = true;
    } else {
      hasGridChip = true;
    }
  }
  const bool plugsLane = flow.plugsActive || hasGridChip;
  const bool streamLane = flow.streamPlugsW > kHomeEps || hasStreamChip;

  paintEdge(edgeGridPlugs_, plugsLane);
  paintEdge(edgeGridAc_, flow.ac5000Active);
  paintEdge(edgeGridOther_, flow.otherActive);
  paintEdge(edgePlugsChips_, hasGridChip);
  paintEdge(edgeStreamPlugs_, streamLane);

  runPair(dashPlugs_, gridMidX, gridBottom + 2, plugsX, loadTop - 2, plugsLane);
  if (flow.streamInjecting) {
    runPair(dashAc_, acX, loadTop - 2, gridMidX, gridBottom + 2, flow.ac5000Active);
  } else {
    runPair(dashAc_, gridMidX, gridBottom + 2, acX, loadTop - 2, flow.ac5000Active);
  }
  runPair(dashOther_, gridMidX, gridBottom + 2, otherX, loadTop - 2, flow.otherActive);
  runPair(dashPlugsChips_, plugsX, plugsBottom + 2, plugsX, kHomeChipY - 2, hasGridChip);
  runPair(dashStreamPlugs_, acX, acBottom + 2, acX, kHomeChipY - 2, streamLane);
}

void P4HomeView::apply(const P4HomeFlow& flow) {
  setWattsLabel(gridWatts_, flow.gridValid, flow.gridW);
  paintFlowNode(gridCard_, flow.gridValid && std::fabs(static_cast<float>(flow.gridW)) > kHomeEps);
  setWattsLabel(plugsWatts_, flow.plugsActive || flow.gridPlugCount > 0, flow.plugsW);
  paintFlowNode(plugsCard_, flow.plugsActive || flow.gridPlugCount > 0);

  if (acSoc_ != nullptr) {
    char socLine[16];
    if (flow.ac5000Valid) {
      std::snprintf(socLine, sizeof(socLine), "%d%%", flow.ac5000Soc);
      lv_label_set_text(acSoc_, socLine);
      lv_obj_set_style_text_color(acSoc_, lv_color_hex(kAccent), 0);
    } else {
      lv_label_set_text(acSoc_, "--%");
      lv_obj_set_style_text_color(acSoc_, lv_color_hex(kMuted), 0);
    }
  }
  setSignedLine(acBatt_, flow.ac5000Valid, "batt", flow.ac5000W);
  char acLine[24];
  std::snprintf(acLine, sizeof(acLine), "AC %d W", flow.streamPlugsW);
  lv_label_set_text(acPlugsWatts_, acLine);
  lv_obj_set_style_text_color(acPlugsWatts_,
                              lv_color_hex(flow.streamPlugsW > 0 ? kAccent : kMuted), 0);
  if (edgeGridAcWatts_ != nullptr) {
    if (!flow.streamEdgeValid) {
      lv_label_set_text(edgeGridAcWatts_, "-- W");
      lv_obj_set_style_text_color(edgeGridAcWatts_, lv_color_hex(kMuted), 0);
    } else {
      char edgeLine[16];
      std::snprintf(edgeLine, sizeof(edgeLine), "%+d W", flow.streamEdgeW);
      lv_label_set_text(edgeGridAcWatts_, edgeLine);
      lv_obj_set_style_text_color(
          edgeGridAcWatts_,
          lv_color_hex(flow.streamEdgeW < 0 ? kDanger : kAccent),
          0);
    }
  }
  paintRadio(acCard_, flow.ac5000Link || flow.streamPlugsW > 0 ? P4Link::Up : P4Link::Down);

  setWattsLabel(otherWatts_, flow.gridValid, flow.otherW);
  paintFlowNode(otherCard_, flow.otherActive);

  applyChips(flow);
  applyLanes(flow);
}

}  // namespace wattcycle::display
