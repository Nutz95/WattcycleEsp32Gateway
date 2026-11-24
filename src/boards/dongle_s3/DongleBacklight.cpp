#include "boards/dongle_s3/DongleBacklight.h"

#include <Arduino.h>

namespace boards::dongle_s3 {

void DongleBacklight::begin(int gpio, bool activeHigh) {
  gpio_ = gpio;
  activeHigh_ = activeHigh;
  if (!isControllable()) {
    return;
  }
  pinMode(gpio_, OUTPUT);
  setOn(true);
}

bool DongleBacklight::isControllable() const {
  return gpio_ >= 0;
}

void DongleBacklight::setOn(bool on) {
  if (!isControllable()) {
    return;
  }
  const bool level = activeHigh_ ? on : !on;
  digitalWrite(gpio_, level ? HIGH : LOW);
}

}  // namespace boards::dongle_s3
