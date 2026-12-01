#include "Display/P4HomeFlowBuilder.h"

#include <cmath>
#include <cstdio>
#include <cstring>

namespace wattcycle::display {
namespace {

constexpr float kHomeEpsW = 0.5f;

int roundWatts(float value) {
  return static_cast<int>(std::floor(value + 0.5f));
}

void appendPlug(P4HomeFlow& flow, const P4PlugsFields& plugs, uint8_t src) {
  const uint8_t dst = flow.plugCount;
  if (dst >= shelly::kMaxShellyPlugs || src >= plugs.count) {
    return;
  }
  std::snprintf(flow.plugNames[dst], sizeof(flow.plugNames[dst]), "%s", plugs.names[src]);
  flow.plugWatts[dst] = roundWatts(plugs.watts[src]);
  flow.plugOnline[dst] = plugs.online[src];
  flow.plugStreamAc[dst] = plugs.streamAc[src];
  flow.plugCount = static_cast<uint8_t>(dst + 1u);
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

  float gridPlugsSum = 0.0f;
  float streamPlugsSum = 0.0f;
  uint8_t gridCount = 0;
  for (uint8_t i = 0; i < plugs.count && i < shelly::kMaxShellyPlugs; ++i) {
    if (plugs.streamAc[i]) {
      appendPlug(flow, plugs, i);
      if (plugs.online[i]) {
        streamPlugsSum += plugs.watts[i];
      }
    }
  }
  for (uint8_t i = 0; i < plugs.count && i < shelly::kMaxShellyPlugs; ++i) {
    if (!plugs.streamAc[i]) {
      appendPlug(flow, plugs, i);
      ++gridCount;
      if (plugs.online[i]) {
        gridPlugsSum += plugs.watts[i];
      }
    }
  }
  flow.gridPlugCount = gridCount;
  flow.plugsW = roundWatts(gridPlugsSum);
  flow.streamPlugsW = roundWatts(streamPlugsSum);
  flow.plugsActive = std::fabs(gridPlugsSum) > kHomeEpsW;

  const auto ac = store.ac5000();
  flow.ac5000Link = ac.linkFresh;
  flow.ac5000Valid = ac.linkFresh && ac.meterValid;
  flow.ac5000W = flow.ac5000Valid ? ac.batteryPowerW : 0;
  flow.ac5000Soc = flow.ac5000Valid ? static_cast<int>(ac.socPercent) : 0;
  flow.streamGridValid = flow.ac5000Valid;
  flow.streamGridW = flow.ac5000Valid ? ac.gridPowerW : 0;
  // Prefer STREAM grid port sign; fall back to battery surplus past AC-out plugs.
  if (flow.streamGridValid && std::fabs(static_cast<float>(flow.streamGridW)) > kHomeEpsW) {
    flow.streamInjecting = flow.streamGridW < 0;
  } else if (flow.ac5000Valid && flow.ac5000W < 0) {
    const float surplus = static_cast<float>(-flow.ac5000W) - streamPlugsSum;
    flow.streamInjecting = surplus > kHomeEpsW;
  }
  flow.ac5000Active =
      (flow.ac5000Valid && (std::fabs(static_cast<float>(flow.ac5000W)) > kHomeEpsW ||
                            std::fabs(static_cast<float>(flow.streamGridW)) > kHomeEpsW)) ||
      std::fabs(streamPlugsSum) > kHomeEpsW;

  // Other = unmetered import load (SM − grid plugs). Floor at 0: net export already
  // shows on Grid; Stream batt/grid/AC are separate. Do not subtract battery W.
  if (flow.gridValid) {
    const float other = static_cast<float>(flow.gridW) - gridPlugsSum;
    flow.otherW = other > 0.0f ? roundWatts(other) : 0;
    flow.otherActive = flow.otherW > 0;
  }
  return flow;
}

}  // namespace wattcycle::display
