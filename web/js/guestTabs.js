(function (global) {
  // Bit index order must match auth::IGuestAccess::kTab* in IGuestAccess.h.
  // Append-only: inserting in the middle would shift stored guest masks on SD.
  global.WattcycleGuestTabs = [
    "overview", "dashboard", "solar", "wattcycle", "ecoflow", "history",
    "cells", "temperatures", "warnings", "gateway", "esp", "reports",
    "home", "smartmeter", "ac5000"
  ];

  function tabBit(name) {
    const index = global.WattcycleGuestTabs.indexOf(name);
    if (index < 0) {
      return 0;
    }
    return 1 << index;
  }

  function maskAllows(mask, name) {
    const bit = tabBit(name);
    return bit !== 0 && (mask & bit) !== 0;
  }

  global.WattcycleGuestTabsApi = {
    tabBit: tabBit,
    maskAllows: maskAllows,
  };
})(window);
