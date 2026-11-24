#pragma once

#include "Display/P4HomeFlow.h"
#include "Display/P4OverviewStyle.h"

#include "lvgl.h"

namespace wattcycle::display {

/// House energy diagram shown beside the bureau Overview on the P4 menu.
class P4HomeView {
 public:
  /// Build the house flow under `parent` (same shell as Overview). Starts hidden.
  void mount(lv_obj_t* parent);
  /// Refresh node text, borders, and lane activity.
  void apply(const P4HomeFlow& flow);
  /// Show or hide the whole house diagram.
  void setVisible(bool visible);

 private:
  void mountGrid(lv_obj_t* parent);
  void mountLoads(lv_obj_t* parent);
  void mountPlugList(lv_obj_t* parent);
  void mountEdges(lv_obj_t* parent);

  lv_obj_t* root_ = nullptr;
  lv_obj_t* gridCard_ = nullptr;
  lv_obj_t* gridWatts_ = nullptr;
  lv_obj_t* plugsCard_ = nullptr;
  lv_obj_t* plugsWatts_ = nullptr;
  lv_obj_t* acCard_ = nullptr;
  lv_obj_t* acWatts_ = nullptr;
  lv_obj_t* otherCard_ = nullptr;
  lv_obj_t* otherWatts_ = nullptr;
  lv_obj_t* plugRows_[shelly::kMaxShellyPlugs] = {};
  lv_obj_t* edgeGridPlugs_ = nullptr;
  lv_obj_t* edgeGridAc_ = nullptr;
  lv_obj_t* edgeGridOther_ = nullptr;
  lv_point_t edgeGridPlugsPts_[2] = {};
  lv_point_t edgeGridAcPts_[2] = {};
  lv_point_t edgeGridOtherPts_[2] = {};
};

}  // namespace wattcycle::display
