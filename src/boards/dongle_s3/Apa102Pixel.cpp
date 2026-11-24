#include "boards/dongle_s3/Apa102Pixel.h"

#include <Arduino.h>

namespace boards::dongle_s3 {

void Apa102Pixel::begin(int dataGpio, int clockGpio) {
  dataGpio_ = dataGpio;
  clockGpio_ = clockGpio;
  if (!isPresent()) {
    return;
  }
  pinMode(dataGpio_, OUTPUT);
  pinMode(clockGpio_, OUTPUT);
  digitalWrite(dataGpio_, LOW);
  digitalWrite(clockGpio_, LOW);
  setRgb(0, 0, 0, 0);
}

bool Apa102Pixel::isPresent() const {
  return dataGpio_ >= 0 && clockGpio_ >= 0;
}

void Apa102Pixel::writeByte(uint8_t value) const {
  for (int bit = 7; bit >= 0; bit -= 1) {
    digitalWrite(dataGpio_, (value >> bit) & 1);
    digitalWrite(clockGpio_, HIGH);
    delayMicroseconds(1);
    digitalWrite(clockGpio_, LOW);
    delayMicroseconds(1);
  }
}

void Apa102Pixel::writeFrame(uint8_t b0, uint8_t b1, uint8_t b2, uint8_t b3) const {
  writeByte(b0);
  writeByte(b1);
  writeByte(b2);
  writeByte(b3);
}

void Apa102Pixel::setRgb(uint8_t r, uint8_t g, uint8_t b, uint8_t brightness) {
  if (!isPresent()) {
    return;
  }
  const uint8_t level = brightness > 31 ? 31 : brightness;
  writeFrame(0, 0, 0, 0);
  writeFrame(static_cast<uint8_t>(0xE0 | level), b, g, r);
  writeFrame(0xFF, 0xFF, 0xFF, 0xFF);
}

}  // namespace boards::dongle_s3
