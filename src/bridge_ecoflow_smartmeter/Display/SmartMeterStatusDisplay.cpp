#include "bridge_ecoflow_smartmeter/Display/SmartMeterStatusDisplay.h"

#include "boards/dongle_s3/ActiveBoardPins.h"
#include "boards/dongle_s3/DongleEspHealthLines.h"
#include "boards/dongle_s3/DonglePanelPalette.h"

#include <Arduino.h>
#include <WiFi.h>

#include <cstdio>

namespace ecoflow_smartmeter::display {
namespace {

using boards::dongle_s3::DonglePanelPalette;
using boards::dongle_s3::kLedClockGpio;
using boards::dongle_s3::kLedDataGpio;

const char* kPageTitles[3] = {"EFSM Overview", "EFSM Link", "EFSM ESP"};

void textLine(TFT_eSprite& canvas, int y, const char* text, uint16_t color) {
  canvas.setTextColor(color, DonglePanelPalette::kBackground);
  canvas.setTextSize(1);
  canvas.drawString(text, 4, y);
}

}  // namespace

void SmartMeterStatusDisplay::begin() {
  statusLed_.begin(kLedDataGpio, kLedClockGpio);
  panel_.begin("efsm-ui", "EF SMARTMETER");
  statusLed_.setRgb(0, 40, 180, 10);
}

void SmartMeterStatusDisplay::setBacklight(bool on) {
  panel_.setBacklight(on);
  if (!on) {
    statusLed_.setRgb(0, 0, 0, 0);
  }
}

bool SmartMeterStatusDisplay::isBacklightOn() const {
  return panel_.isBacklightOn();
}

uint8_t SmartMeterStatusDisplay::pageIndex() const {
  return pageIndex_;
}

void SmartMeterStatusDisplay::nextPage() {
  pageIndex_ = static_cast<uint8_t>((pageIndex_ + 1) % kPageCount);
}

void SmartMeterStatusDisplay::previousPage() {
  pageIndex_ = static_cast<uint8_t>((pageIndex_ + kPageCount - 1) % kPageCount);
}

void SmartMeterStatusDisplay::updateStatusLed(bool bleConnected, bool bleAuthenticated,
                                              bool backlightOn) {
  if (!backlightOn) {
    statusLed_.setRgb(0, 0, 0, 0);
    return;
  }
  if (bleAuthenticated) {
    statusLed_.setRgb(0, 220, 40, 12);
  } else if (bleConnected) {
    statusLed_.setRgb(220, 160, 0, 12);
  } else {
    statusLed_.setRgb(220, 40, 0, 12);
  }
}

void SmartMeterStatusDisplay::drawOverview(bool bleConnected, bool bleAuthenticated,
                                           const models::SmartMeterTelemetry& telemetry,
                                           const SmartMeterDongleLink& link) {
  panel_.drawChrome(kPageTitles[0], pageIndex_, kPageCount);
  TFT_eSprite& canvas = panel_.canvas();
  char line[40];

  if (!bleAuthenticated) {
    textLine(canvas, 20, bleConnected ? "BLE auth…" : "BLE down",
             bleConnected ? DonglePanelPalette::kWarn : DonglePanelPalette::kDanger);
    textLine(canvas, 34, "waiting meter", DonglePanelPalette::kMuted);
  } else if (!telemetry.powerValid) {
    textLine(canvas, 20, "auth OK", DonglePanelPalette::kAccent);
    textLine(canvas, 34, "grid -- W", DonglePanelPalette::kWarn);
  } else {
    std::snprintf(line, sizeof(line), "grid %d W", static_cast<int>(telemetry.gridPowerW));
    textLine(canvas, 18, line, DonglePanelPalette::kAccent);
    if (telemetry.energyValid) {
      std::snprintf(line, sizeof(line), "today %lu Wh",
                    static_cast<unsigned long>(telemetry.gridEnergyWh));
      textLine(canvas, 34, line, DonglePanelPalette::kText);
    } else {
      textLine(canvas, 34, "today -- Wh", DonglePanelPalette::kMuted);
    }
  }

  std::snprintf(line, sizeof(line), "%s  %s  ch%u", bleConnected ? "BLE" : "BLE!",
                link.espNowReady ? "NOW" : "NOW!", link.channel);
  textLine(canvas, 62, line,
           (bleConnected && link.espNowReady) ? DonglePanelPalette::kAccent
                                              : DonglePanelPalette::kDanger);
}

void SmartMeterStatusDisplay::drawLink(bool bleConnected, bool bleAuthenticated,
                                       const char* lastError, const SmartMeterDongleLink& link) {
  panel_.drawChrome(kPageTitles[1], pageIndex_, kPageCount);
  TFT_eSprite& canvas = panel_.canvas();
  char line[48];
  std::snprintf(line, sizeof(line), "%s  %s", bleConnected ? "BLE up" : "BLE down",
                bleAuthenticated ? "auth OK" : "auth --");
  textLine(canvas, 18, line,
           (bleConnected && bleAuthenticated) ? DonglePanelPalette::kAccent
                                              : DonglePanelPalette::kDanger);
  std::snprintf(line, sizeof(line), "NOW %s ch%u", link.espNowReady ? "OK" : "DOWN", link.channel);
  textLine(canvas, 32, line,
           link.espNowReady ? DonglePanelPalette::kAccent : DonglePanelPalette::kDanger);
  textLine(canvas, 46, link.peerMac != nullptr && link.peerMac[0] != '\0' ? link.peerMac : "(no peer)",
           DonglePanelPalette::kText);
  textLine(canvas, 60, lastError != nullptr && lastError[0] != '\0' ? lastError : "link idle",
           DonglePanelPalette::kMuted);
}

void SmartMeterStatusDisplay::drawEsp(const ecoflow::esp_sys::EspHealthSnapshot& health) {
  const String mac = WiFi.macAddress();
  boards::dongle_s3::DongleEspHealthLines lines;
  lines.macAddress = mac.length() ? mac.c_str() : "";
  lines.cpuCore0Percent = health.cpuCore0Percent;
  lines.cpuCore1Percent = health.cpuCore1Percent;
  lines.freeHeapBytes = health.freeHeapBytes;
  lines.uptimeSeconds = health.uptimeSeconds;
  lines.chipTemperatureC = health.chipTemperatureC;
  panel_.drawEspPage(kPageTitles[2], pageIndex_, kPageCount, lines);
}

void SmartMeterStatusDisplay::render(bool bleConnected, bool bleAuthenticated,
                                     const models::SmartMeterTelemetry& telemetry,
                                     const char* lastError, const SmartMeterDongleLink& link,
                                     const ecoflow::esp_sys::EspHealthSnapshot& health) {
  if (!panel_.ready()) {
    return;
  }
  switch (pageIndex_) {
    case 0:
      drawOverview(bleConnected, bleAuthenticated, telemetry, link);
      break;
    case 1:
      drawLink(bleConnected, bleAuthenticated, lastError, link);
      break;
    case 2:
      drawEsp(health);
      break;
    default:
      drawOverview(bleConnected, bleAuthenticated, telemetry, link);
      break;
  }
  panel_.present();
  updateStatusLed(bleConnected, bleAuthenticated, panel_.isBacklightOn());
}

}  // namespace ecoflow_smartmeter::display
