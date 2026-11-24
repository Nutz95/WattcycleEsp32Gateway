/// EcoFlow Smart Meter bridge (LilyGO) — V3 BLE auth + EFSM ESP-NOW.
#include "CompositionRoot/SmartMeterApplication.h"
#include "Config/AppConfigFactory.h"
#include "EcoFlow/Ble/EcoFlowBleClient.h"
#include "Esp/EspHealthSampler.h"
#include "boards/dongle_s3/DongleButtonSource.h"
#include "bridge_ecoflow_smartmeter/Display/SmartMeterStatusDisplay.h"
#include "bridge_ecoflow_smartmeter/EspNow/SmartMeterEspNowPublisher.h"
#include "bridge_ecoflow_smartmeter/Models/SmartMeterGridStore.h"

#include <Arduino.h>

#include "soc/rtc_cntl_reg.h"
#include "soc/soc.h"

namespace {

ecoflow_smartmeter::composition::SmartMeterApplication* gApplication = nullptr;

}  // namespace

void setup() {
  delay(1200);
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);
  Serial.begin(115200);
  delay(200);
  Serial.println();
  Serial.println(F("[efsm] console up (LilyGO T-Dongle-S3)"));

  const ecoflow::config::AppConfig config = ecoflow::config::AppConfigFactory::fromBuildFlags();
  static ecoflow::ble::EcoFlowBleClient bleClient;
  static ecoflow_smartmeter::models::SmartMeterGridStore gridStore;
  static ecoflow_smartmeter::espnow_tx::SmartMeterEspNowPublisher espNowPublisher;
  static ecoflow::esp_sys::EspHealthSampler espHealth;
  static ecoflow_smartmeter::display::SmartMeterStatusDisplay statusDisplay;
  static boards::dongle_s3::DongleButtonSource buttonSource;

  bleClient.setDisplayUploadHook(&ecoflow_smartmeter::models::SmartMeterGridStore::onDisplayUpload,
                                 &gridStore);

  static ecoflow_smartmeter::composition::SmartMeterApplication application(
      config, bleClient, gridStore, espNowPublisher, espHealth, statusDisplay, buttonSource);
  gApplication = &application;
  application.begin();
}

void loop() {
  if (gApplication != nullptr) {
    gApplication->loop();
  }
}
