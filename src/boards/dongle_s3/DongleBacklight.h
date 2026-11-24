#pragma once

namespace boards::dongle_s3 {

/// GPIO backlight when present (LilyGO); no-op when hard-wired (Pocket).
class DongleBacklight {
 public:
  void begin(int gpio, bool activeHigh);
  void setOn(bool on);
  bool isControllable() const;

 private:
  int gpio_ = -1;
  bool activeHigh_ = false;
};

}  // namespace boards::dongle_s3
