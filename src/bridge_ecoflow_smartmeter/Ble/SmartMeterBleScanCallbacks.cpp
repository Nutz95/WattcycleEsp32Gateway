#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleScanCallbacks.h"

#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleAdvMatcher.h"

#include <Arduino.h>

#include <cstdio>
#include <cstring>

namespace ecoflow_smartmeter::ble {
namespace {

bool alreadyLogged(const char loggedAddresses[][18], uint32_t loggedCount, const char* address) {
  for (uint32_t i = 0; i < loggedCount; ++i) {
    if (std::strcmp(loggedAddresses[i], address) == 0) {
      return true;
    }
  }
  return false;
}

}  // namespace

void SmartMeterBleScanCallbacks::clear() {
  hit_ = SmartMeterBleScanHit{};
  seenCount_ = 0;
  loggedCount_ = 0;
  for (size_t i = 0; i < kMaxLogged; ++i) {
    loggedAddresses_[i][0] = '\0';
  }
}

bool SmartMeterBleScanCallbacks::hasHit() const {
  return hit_.valid;
}

const SmartMeterBleScanHit& SmartMeterBleScanCallbacks::hit() const {
  return hit_;
}

uint32_t SmartMeterBleScanCallbacks::seenCount() const {
  return seenCount_;
}

uint32_t SmartMeterBleScanCallbacks::loggedCount() const {
  return loggedCount_;
}

void SmartMeterBleScanCallbacks::onResult(const NimBLEAdvertisedDevice* advertisedDevice) {
  if (advertisedDevice == nullptr) {
    return;
  }
  ++seenCount_;

  const std::string addrStd = advertisedDevice->getAddress().toString();
  const char* address = addrStd.c_str();
  char label[40] = {};
  formatAdvertisementLabel(*advertisedDevice, label, sizeof(label));

  // Always surface EcoFlow manufacturer ads (0xB5B5 → label starts with EF:).
  const bool ecoflowLike = (std::strncmp(label, "EF:", 3) == 0);
  if ((ecoflowLike || loggedCount_ < kMaxLogged) &&
      !alreadyLogged(loggedAddresses_, loggedCount_, address)) {
    if (loggedCount_ < kMaxLogged) {
      std::snprintf(loggedAddresses_[loggedCount_], sizeof(loggedAddresses_[loggedCount_]), "%s",
                    address);
      ++loggedCount_;
    }
    Serial.printf("[efsm-scan] near name='%s' addr=%s type=%u rssi=%d mfg=%d\n", label, address,
                  static_cast<unsigned>(advertisedDevice->getAddressType()),
                  advertisedDevice->getRSSI(), advertisedDevice->haveManufacturerData() ? 1 : 0);
  }

  char sn[20] = {};
  if (!isSmartMeterAdvertisement(*advertisedDevice, sn, sizeof(sn))) {
    return;
  }

  const int32_t rssi = advertisedDevice->getRSSI();
  if (hit_.valid && rssi < hit_.rssi) {
    return;
  }

  hit_.valid = true;
  hit_.rssi = rssi;
  hit_.addressType = advertisedDevice->getAddressType();
  std::snprintf(hit_.address, sizeof(hit_.address), "%s", address);
  if (sn[0] != '\0') {
    std::snprintf(hit_.name, sizeof(hit_.name), "%s", sn);
  } else {
    std::snprintf(hit_.name, sizeof(hit_.name), "%s", label);
  }
  Serial.printf("[efsm-scan] HIT name='%s' addr=%s type=%u rssi=%d\n", hit_.name, hit_.address,
                static_cast<unsigned>(hit_.addressType), hit_.rssi);
}

}  // namespace ecoflow_smartmeter::ble
