/// P1 step 1: LilyGO T-Dongle-S3 BLE scan for EcoFlow Smart Meter (EF-ES*).
#include "boards/dongle_s3/ActiveBoardPins.h"
#include "boards/dongle_s3/Apa102Pixel.h"
#include "boards/dongle_s3/DongleBacklight.h"
#include "boards/dongle_s3/Rgb565Color.h"
#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleScanner.h"

#include <Arduino.h>
#include <TFT_eSPI.h>

namespace {

using boards::dongle_s3::Apa102Pixel;
using boards::dongle_s3::DongleBacklight;
using boards::dongle_s3::Rgb565Color;
using boards::dongle_s3::kBacklightActiveHigh;
using boards::dongle_s3::kBacklightGpio;
using boards::dongle_s3::kBoardName;
using boards::dongle_s3::kLedClockGpio;
using boards::dongle_s3::kLedDataGpio;
using boards::dongle_s3::kTftPortraitHeight;
using boards::dongle_s3::kTftPortraitWidth;
using ecoflow_smartmeter::ble::SmartMeterBleScanner;

TFT_eSPI tft = TFT_eSPI(kTftPortraitWidth, kTftPortraitHeight);
DongleBacklight backlight;
Apa102Pixel statusLed;
SmartMeterBleScanner scanner;
uint32_t nextScanMs = 0;
bool haveHit = false;

void paintStatus(const char* line1, const char* line2, uint16_t bg) {
  tft.fillScreen(bg);
  tft.setTextDatum(TL_DATUM);
  tft.setTextColor(Rgb565Color::fromRgb(255, 255, 255), bg);
  tft.drawString(line1, 4, 8, 2);
  if (line2 != nullptr && line2[0] != '\0') {
    tft.drawString(line2, 4, 32, 2);
  }
}

}  // namespace

void setup() {
  delay(800);
  Serial.begin(115200);
  delay(200);
  Serial.println();
  Serial.printf("=== %s Smart Meter BLE scan ===\n", kBoardName);
  Serial.println(F("Looking for adv name EF-ES* / 877609 / ES81"));

  backlight.begin(kBacklightGpio, kBacklightActiveHigh);
  statusLed.begin(kLedDataGpio, kLedClockGpio);
  tft.begin();
  tft.setRotation(1);
  paintStatus("EFSM scan", "searching…", Rgb565Color::fromRgb(0, 40, 80));
  statusLed.setRgb(0, 40, 180, 10);

  scanner.begin();
  nextScanMs = millis();
}

void loop() {
  const uint32_t now = millis();
  if (now < nextScanMs) {
    delay(20);
    return;
  }

  statusLed.setRgb(180, 120, 0, 10);
  paintStatus("scanning", "EF-ES*", Rgb565Color::fromRgb(40, 40, 0));
  const bool found = scanner.scanOnce(12000);
  if (found) {
    haveHit = true;
    const auto& hit = scanner.lastHit();
    paintStatus(hit.name, hit.address, Rgb565Color::fromRgb(0, 90, 30));
    statusLed.setRgb(0, 220, 40, 12);
    nextScanMs = now + 15000;
  } else {
    paintStatus(haveHit ? "lost?" : "no hit", "retry…", Rgb565Color::fromRgb(80, 20, 0));
    statusLed.setRgb(220, 40, 0, 10);
    nextScanMs = now + 3000;
  }
}
