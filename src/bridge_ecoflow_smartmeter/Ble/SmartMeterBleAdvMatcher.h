#pragma once

#include <NimBLEDevice.h>

namespace ecoflow_smartmeter::ble {

/// True when adv name / EcoFlow mfg 0xB5B5 SN looks like Smart Meter ES81.
bool isSmartMeterAdvertisement(const NimBLEAdvertisedDevice& device, char* outSn,
                               size_t outSnBytes);

/// Fill a short debug label (name or SN or "?") into outLabel.
void formatAdvertisementLabel(const NimBLEAdvertisedDevice& device, char* outLabel,
                              size_t outLabelBytes);

}  // namespace ecoflow_smartmeter::ble
