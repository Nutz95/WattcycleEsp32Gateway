#include "Meter/Spp/AtorchSppHardReset.h"

#include <Arduino.h>
#include <esp_bt.h>
#include <esp_bt_main.h>

namespace xt369p::meter {
namespace {

void logIfUnexpected(const char* step, esp_err_t err) {
  if (err == ESP_OK || err == ESP_ERR_INVALID_STATE) {
    return;
  }
  Serial.printf("SPP hard-reset %s: %s\n", step, esp_err_to_name(err));
}

}  // namespace

void AtorchSppHardReset::deinitController() {
  Serial.println("SPP hard-reset: deinit Classic controller");
  logIfUnexpected("bluedroid_disable", esp_bluedroid_disable());
  logIfUnexpected("bluedroid_deinit", esp_bluedroid_deinit());
  logIfUnexpected("controller_disable", esp_bt_controller_disable());
  logIfUnexpected("controller_deinit", esp_bt_controller_deinit());
  delay(500);
}

}  // namespace xt369p::meter
