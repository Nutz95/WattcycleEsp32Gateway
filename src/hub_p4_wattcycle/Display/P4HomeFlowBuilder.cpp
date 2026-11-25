#include "Display/P4HomeFlowBuilder.h"

#include <cmath>
#include <cstdio>
#include <cstring>

namespace wattcycle::display {
namespace {

constexpr float kHomeEpsW = 3.0f;

int roundWatts(float value) {
  return static_cast<int>(std::floor(value + 0.5f));
}

}  // namespace

P4HomeFlow buildP4HomeFlow(const telemetry::ITelemetryStore& store, const P4PlugsFields& plugs) {
  const auto smart = store.smartMeter();
  P4HomeFlow flow;
  flow.gridLink = smart.linkFresh && smart.bleConnected;
  flow.gridValid = flow.gridLink && smart.powerValid;
  if (flow.gridValid) {
    flow.gridW = smart.gridPowerW;
  }

  flow.plugCount = plugs.count;
  float gridPlugsSum = 0.0f;
  float streamPlugsSum = 0.0f;
  for (uint8_t i = 0; i < plugs.count && i < shelly::kMaxShellyPlugs; ++i) {
    std::snprintf(flow.plugNames[i], sizeof(flow.plugNames[i]), "%s", plugs.names[i]);
    flow.plugWatts[i] = roundWatts(plugs.watts[i]);
    flow.plugOnline[i] = plugs.online[i];
    flow.plugStreamAc[i] = plugs.streamAc[i];
    if (!plugs.online[i]) {
      continue;
    }
    if (plugs.streamAc[i]) {
      streamPlugsSum += plugs.watts[i];
    } else {
      gridPlugsSum += plugs.watts[i];
    }
  }
  flow.plugsW = roundWatts(gridPlugsSum);
  flow.streamPlugsW = roundWatts(streamPlugsSum);
  flow.plugsActive = std::fabs(gridPlugsSum) > kHomeEpsW;

  const auto ac = store.ac5000();
  flow.ac5000Link = ac.linkFresh;
  flow.ac5000Valid = ac.linkFresh && ac.meterValid;
  flow.ac5000W = flow.ac5000Valid ? ac.batteryPowerW : 0;
  flow.ac5000Active =
      flow.ac5000Valid && std::fabs(static_cast<float>(flow.ac5000W)) > kHomeEpsW;

  if (flow.gridValid) {
    const float other =
        static_cast<float>(flow.gridW) - gridPlugsSum - static_cast<float>(flow.ac5000W);
    flow.otherW = roundWatts(other);
    flow.otherActive = std::fabs(other) > kHomeEpsW;
  }
  return flow;
}

}  // namespace wattcycle::display
