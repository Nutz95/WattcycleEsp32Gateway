#pragma once

#include "Display/IHubPageNavigator.h"
#include "Display/P4EnergyDash.h"
#include "Display/P4HomeFlow.h"
#include "Display/P4OverviewStyle.h"

#include "lvgl.h"

namespace wattcycle::display {

constexpr uint8_t kHomeChipSlots = 4;

/// House energy diagram shown beside the bureau Overview on the P4 menu.
class P4HomeView {
 public:
  /// Build the house flow under `parent`. Starts hidden. Taps use `navigator`.
  void mount(lv_obj_t* parent, IHubPageNavigator* navigator);
  /// Refresh node text, borders, chips, and lane activity.
  void apply(const P4HomeFlow& flow);
  /// Show or hide the whole house diagram.
  void setVisible(bool visible);

 private:
  void mountGrid(lv_obj_t* parent);
  void mountLoads(lv_obj_t* parent);
  void mountChips(lv_obj_t* parent);
  void mountEdges(lv_obj_t* parent);
  void applyChips(const P4HomeFlow& flow);
  void applyLanes(const P4HomeFlow& flow);

  IHubPageNavigator* navigator_ = nullptr;
  lv_obj_t* root_ = nullptr;
  lv_obj_t* gridCard_ = nullptr;
  lv_obj_t* gridWatts_ = nullptr;
  lv_obj_t* plugsCard_ = nullptr;
  lv_obj_t* plugsWatts_ = nullptr;
  lv_obj_t* acCard_ = nullptr;
  lv_obj_t* acSoc_ = nullptr;
  lv_obj_t* acBatt_ = nullptr;
  lv_obj_t* acPlugsWatts_ = nullptr;
  lv_obj_t* otherCard_ = nullptr;
  lv_obj_t* otherWatts_ = nullptr;
  lv_obj_t* gridChipCards_[kHomeChipSlots] = {};
  lv_obj_t* gridChipLabels_[kHomeChipSlots] = {};
  lv_obj_t* streamChipCards_[kHomeChipSlots] = {};
  lv_obj_t* streamChipLabels_[kHomeChipSlots] = {};
  lv_obj_t* edgeGridPlugs_ = nullptr;
  lv_obj_t* edgeGridAc_ = nullptr;
  lv_obj_t* edgeGridAcWatts_ = nullptr;
  lv_obj_t* edgeGridOther_ = nullptr;
  lv_obj_t* edgePlugsChips_ = nullptr;
  lv_obj_t* edgeStreamPlugs_ = nullptr;
  lv_point_t edgeGridPlugsPts_[2] = {};
  lv_point_t edgeGridAcPts_[2] = {};
  lv_point_t edgeGridOtherPts_[2] = {};
  lv_point_t edgePlugsChipsPts_[2] = {};
  lv_point_t edgeStreamPlugsPts_[2] = {};
  P4EnergyDash dashPlugs_[2] = {};
  P4EnergyDash dashAc_[2] = {};
  P4EnergyDash dashOther_[2] = {};
  P4EnergyDash dashPlugsChips_[2] = {};
  P4EnergyDash dashStreamPlugs_[2] = {};
};

}  // namespace wattcycle::display
