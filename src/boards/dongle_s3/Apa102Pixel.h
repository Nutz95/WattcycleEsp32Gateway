#pragma once

#include <cstdint>

namespace boards::dongle_s3 {

/// Bit-bang one APA102 / DotStar pixel (LilyGO T-Dongle RGB).
class Apa102Pixel {
 public:
  /// No-op when dataGpio or clockGpio is negative (Pocket has no LED).
  void begin(int dataGpio, int clockGpio);
  void setRgb(uint8_t r, uint8_t g, uint8_t b, uint8_t brightness = 16);
  bool isPresent() const;

 private:
  void writeByte(uint8_t value) const;
  void writeFrame(uint8_t b0, uint8_t b1, uint8_t b2, uint8_t b3) const;

  int dataGpio_ = -1;
  int clockGpio_ = -1;
};

}  // namespace boards::dongle_s3
