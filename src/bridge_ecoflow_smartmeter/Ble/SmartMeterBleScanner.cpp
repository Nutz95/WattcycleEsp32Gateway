#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleScanner.h"

#include <Arduino.h>
#include <NimBLEDevice.h>

namespace ecoflow_smartmeter::ble {

void SmartMeterBleScanner::begin() {
  if (begun_) {
    return;
  }
  NimBLEDevice::init("efsm-scan");
  NimBLEDevice::setPower(ESP_PWR_LVL_P9);
  begun_ = true;
  Serial.println(F("[efsm-scan] NimBLE ready"));
}

bool SmartMeterBleScanner::scanOnce(uint32_t durationMs) {
  if (!begun_) {
    begin();
  }

  callbacks_.clear();
  NimBLEScan* scan = NimBLEDevice::getScan();
  scan->setScanCallbacks(&callbacks_, false);
  scan->setActiveScan(true);
  scan->setDuplicateFilter(false);
  scan->setInterval(160);
  scan->setWindow(80);
  scan->clearResults();

  Serial.printf("[efsm-scan] start %u ms (EF-ES* / ES81 / mfg 0xB5B5)\n",
                static_cast<unsigned>(durationMs));
  // NimBLE-Arduino 2.x: duration argument is milliseconds (same as Delta 3 bridge).
  scan->start(durationMs, false, true);
  const uint32_t startedMs = millis();
  while ((millis() - startedMs) < durationMs) {
    delay(50);
  }
  scan->stop();
  scan->clearResults();
  scan->setScanCallbacks(nullptr, false);

  Serial.printf("[efsm-scan] pass done: ads=%u uniqueLogged=%u hit=%d\n",
                static_cast<unsigned>(callbacks_.seenCount()),
                static_cast<unsigned>(callbacks_.loggedCount()), callbacks_.hasHit() ? 1 : 0);

  if (!callbacks_.hasHit()) {
    if (callbacks_.seenCount() == 0) {
      Serial.println(F("[efsm-scan] ZERO ads — BLE stack/radio issue or RF silent"));
    } else {
      Serial.println(F("[efsm-scan] no Smart Meter — close EcoFlow app (1 BLE client max)"));
      Serial.println(F("[efsm-scan] put dongle next to meter; wake BLE from app then disconnect"));
    }
    return false;
  }

  const SmartMeterBleScanHit& hit = callbacks_.hit();
  Serial.printf("[efsm-scan] BEST name='%s' addr=%s type=%u rssi=%d\n", hit.name, hit.address,
                static_cast<unsigned>(hit.addressType), hit.rssi);
  Serial.println(F("[efsm-scan] set User env ECOFLOW_SMARTMETER_BLE_ADDRESS to that MAC"));
  return true;
}

const SmartMeterBleScanHit& SmartMeterBleScanner::lastHit() const {
  return callbacks_.hit();
}

}  // namespace ecoflow_smartmeter::ble
