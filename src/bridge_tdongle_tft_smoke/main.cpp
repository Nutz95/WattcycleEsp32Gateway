/// Pocket/LilyGO dongle TFT smoke — PSRAM double-buffer + APP_CPU UI task.
#include "boards/common/AppCoreDisplayUiTask.h"
#include "boards/common/IUiFrameSource.h"
#include "boards/dongle_s3/ActiveBoardPins.h"
#include "boards/dongle_s3/Apa102Pixel.h"
#include "boards/dongle_s3/DongleBacklight.h"
#include "boards/dongle_s3/DonglePsramDoubleBuffer.h"
#include "boards/dongle_s3/Rgb565Color.h"

#include <Arduino.h>
#include <TFT_eSPI.h>

namespace {

using boards::dongle_s3::Apa102Pixel;
using boards::dongle_s3::DongleBacklight;
using boards::dongle_s3::DonglePsramDoubleBuffer;
using boards::dongle_s3::Rgb565Color;
using boards::dongle_s3::kBacklightActiveHigh;
using boards::dongle_s3::kBacklightGpio;
using boards::dongle_s3::kBoardName;
using boards::dongle_s3::kButtonGpio;
using boards::dongle_s3::kDisplayHeight;
using boards::dongle_s3::kDisplayWidth;
using boards::dongle_s3::kLedClockGpio;
using boards::dongle_s3::kLedDataGpio;
using boards::dongle_s3::kTftPortraitHeight;
using boards::dongle_s3::kTftPortraitWidth;
using boards::ui::AppCoreDisplayUiTask;
using boards::ui::IUiFrameSource;

struct ColorStep {
  uint16_t color;
  uint8_t ledR;
  uint8_t ledG;
  uint8_t ledB;
  const char* name;
};

// Primaries + mid-tones: yellow/cyan diagnose BGR vs byte-swap; white/black check invert.
constexpr ColorStep kSteps[] = {
    {Rgb565Color::fromRgb(255, 0, 0), 255, 0, 0, "RED"},
    {Rgb565Color::fromRgb(0, 255, 0), 0, 255, 0, "GREEN"},
    {Rgb565Color::fromRgb(0, 0, 255), 0, 0, 255, "BLUE"},
    {Rgb565Color::fromRgb(255, 220, 0), 255, 180, 0, "YELLOW"},
    {Rgb565Color::fromRgb(0, 255, 255), 0, 200, 200, "CYAN"},
    {Rgb565Color::fromRgb(255, 0, 255), 200, 0, 200, "MAGENTA"},
    {Rgb565Color::fromRgb(255, 255, 255), 255, 255, 255, "WHITE"},
    {Rgb565Color::fromRgb(0, 0, 0), 8, 8, 8, "BLACK"},
};

TFT_eSPI tft = TFT_eSPI(kTftPortraitWidth, kTftPortraitHeight);
DonglePsramDoubleBuffer frame(tft);
DongleBacklight backlight;
Apa102Pixel statusLed;
bool buttonWasDown = false;
uint32_t lastButtonLogMs = 0;
uint32_t completedLaps = 0;
uint32_t lastBlinkLap = 0;
uint32_t backlightOffUntilMs = 0;

class SmokeUiSource : public IUiFrameSource {
 public:
  bool isDisplayAsleep() const override {
    return false;
  }

  void refreshIfDirty() override {
    const ColorStep& step = kSteps[stepIndex_];
    TFT_eSprite& s = frame.drawTarget();
    s.fillSprite(step.color);
    s.setTextDatum(MC_DATUM);
    const uint16_t label =
        (step.color == Rgb565Color::fromRgb(0, 0, 0))
            ? Rgb565Color::fromRgb(255, 255, 255)
            : Rgb565Color::fromRgb(0, 0, 0);
    s.setTextColor(label, step.color);
    s.drawString(step.name, kDisplayWidth / 2, kDisplayHeight / 2, 2);
    frame.present();
    statusLed.setRgb(step.ledR, step.ledG, step.ledB, 12);
    Serial.printf("[smoke-ui] core=%d %s\n", xPortGetCoreID(), step.name);
    stepIndex_ = (stepIndex_ + 1) % (sizeof(kSteps) / sizeof(kSteps[0]));
    if (stepIndex_ == 0) {
      completedLaps += 1;
    }
  }

 private:
  size_t stepIndex_ = 0;
};

SmokeUiSource smokeSource;
AppCoreDisplayUiTask displayUi(smokeSource);

void pollButton() {
  const bool down = digitalRead(kButtonGpio) == LOW;
  const uint32_t now = millis();
  if (down && !buttonWasDown) {
    Serial.println(F("[smoke] button press"));
  }
  if (down && (now - lastButtonLogMs) > 2000) {
    Serial.println(F("[smoke] button held"));
    lastButtonLogMs = now;
  }
  if (!down) {
    lastButtonLogMs = now;
  }
  buttonWasDown = down;
}

}  // namespace

void setup() {
  Serial.begin(115200);
  delay(800);
  Serial.println();
  Serial.printf("=== %s TFT smoke (PSRAM x2 + APP_CPU) ===\n", kBoardName);
  Serial.printf("heap=%u psram=%u setup_core=%d\n", ESP.getFreeHeap(), ESP.getFreePsram(),
                xPortGetCoreID());
  Serial.printf("BL gpio=%d LED DI=%d CI=%d BTN=%d\n", kBacklightGpio, kLedDataGpio, kLedClockGpio,
                kButtonGpio);

  pinMode(kButtonGpio, INPUT_PULLUP);
  backlight.begin(kBacklightGpio, kBacklightActiveHigh);
  statusLed.begin(kLedDataGpio, kLedClockGpio);
  if (backlight.isControllable()) {
    Serial.println(F("backlight: GPIO controllable"));
  } else {
    Serial.println(F("backlight: hard-wired / absent"));
  }
  if (statusLed.isPresent()) {
    Serial.println(F("APA102: present"));
  } else {
    Serial.println(F("APA102: absent"));
  }

  Serial.println(F("tft.begin..."));
  tft.begin();
  Serial.println(F("tft.begin ok"));
  tft.setRotation(1);

  if (!frame.begin(kDisplayWidth, kDisplayHeight)) {
    Serial.println(F("FATAL: PSRAM double buffer alloc failed"));
    return;
  }

  smokeSource.refreshIfDirty();

  boards::ui::AppCoreDisplayUiTaskConfig displayUiConfig;
  displayUiConfig.taskName = "smokeUi";
  displayUiConfig.stackWords = 3072;
  displayUiConfig.priority = 1;
  displayUiConfig.refreshMs = 1100;
  displayUiConfig.coreId = AppCoreDisplayUiTask::kAppCoreId;
  if (!displayUi.start(displayUiConfig)) {
    Serial.println(F("FATAL: display UI task failed"));
  }
  Serial.println(F("setup done — color cycle + LED; watch BL blink each lap"));
}

void serviceBacklightBlink() {
  if (!backlight.isControllable()) {
    return;
  }
  const uint32_t now = millis();
  if (backlightOffUntilMs != 0) {
    if (now >= backlightOffUntilMs) {
      backlight.setOn(true);
      backlightOffUntilMs = 0;
      Serial.println(F("[smoke] backlight ON"));
    }
    return;
  }
  if (completedLaps > 0 && completedLaps != lastBlinkLap) {
    lastBlinkLap = completedLaps;
    backlight.setOn(false);
    backlightOffUntilMs = now + 400;
    Serial.println(F("[smoke] backlight OFF 400ms"));
  }
}

void loop() {
  pollButton();
  serviceBacklightBlink();
  delay(20);
}
