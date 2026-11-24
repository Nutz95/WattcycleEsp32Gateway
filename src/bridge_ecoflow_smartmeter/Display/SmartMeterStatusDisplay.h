#pragma once

#include "Esp/EspHealthSnapshot.h"
#include "boards/dongle_s3/Apa102Pixel.h"
#include "boards/dongle_s3/DonglePanelShell.h"
#include "bridge_ecoflow_smartmeter/Display/SmartMeterDongleLink.h"
#include "bridge_ecoflow_smartmeter/Models/SmartMeterTelemetry.h"

#include <cstdint>

namespace ecoflow_smartmeter::display {

/// LilyGO Smart Meter UI: Overview / Link / ESP + APA102 link LED.
class SmartMeterStatusDisplay {
 public:
  /// Init ST7735 chrome + APA102.
  void begin();
  /// Draw the active page from BLE / grid / ESP-NOW / health.
  void render(bool bleConnected, bool bleAuthenticated, const models::SmartMeterTelemetry& telemetry,
              const char* lastError, const SmartMeterDongleLink& link,
              const ecoflow::esp_sys::EspHealthSnapshot& health);
  /// Advance page (wraps).
  void nextPage();
  /// Go back one page (wraps).
  void previousPage();
  /// Current page index.
  uint8_t pageIndex() const;
  /// Toggle backlight; turns the status LED off when sleeping.
  void setBacklight(bool on);
  /// Whether panel output is considered on.
  bool isBacklightOn() const;

 private:
  static constexpr uint8_t kPageCount = 3;

  void drawOverview(bool bleConnected, bool bleAuthenticated,
                    const models::SmartMeterTelemetry& telemetry, const SmartMeterDongleLink& link);
  void drawLink(bool bleConnected, bool bleAuthenticated, const char* lastError,
                const SmartMeterDongleLink& link);
  void drawEsp(const ecoflow::esp_sys::EspHealthSnapshot& health);
  void updateStatusLed(bool bleConnected, bool bleAuthenticated, bool backlightOn);

  boards::dongle_s3::DonglePanelShell panel_;
  boards::dongle_s3::Apa102Pixel statusLed_{};
  uint8_t pageIndex_ = 0;
};

}  // namespace ecoflow_smartmeter::display
