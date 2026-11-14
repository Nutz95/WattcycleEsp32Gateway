#include "Meter/Spp/AtorchSppClient.h"

#include "Meter/Protocol/AtorchCommands.h"
#include "Meter/Spp/AtorchSppHardReset.h"
#include "Meter/Spp/SppRecyclePolicy.h"
#include "Util/SafeCopy.h"

#include <cstdio>
#include <cstring>
#include <string>

#include <Arduino.h>
#include <BTAddress.h>
#include <BTAdvertisedDevice.h>
#include <BTScan.h>
#include <esp_bt.h>

namespace xt369p::meter {

bool AtorchSppClient::parseBtAddress(const char* text, uint8_t out[6]) {
  if (text == nullptr || text[0] == '\0') {
    return false;
  }
  unsigned int b[6] = {};
  if (std::sscanf(text, "%02x:%02x:%02x:%02x:%02x:%02x", &b[0], &b[1], &b[2], &b[3], &b[4],
                  &b[5]) != 6 &&
      std::sscanf(text, "%02X:%02X:%02X:%02X:%02X:%02X", &b[0], &b[1], &b[2], &b[3], &b[4],
                  &b[5]) != 6) {
    return false;
  }
  for (int i = 0; i < 6; ++i) {
    out[i] = static_cast<uint8_t>(b[i]);
  }
  return true;
}

bool AtorchSppClient::looksLikeBogusAddress(const uint8_t addr[6]) {
  return addr[0] == 0 && addr[1] == 0 && addr[2] == 0;
}

void AtorchSppClient::applyClassicTxPower() {
  esp_bredr_tx_power_set(ESP_PWR_LVL_N0, ESP_PWR_LVL_P9);
}

void AtorchSppClient::stopSerialBt() {
  serialBt_.disconnect();
  serialBt_.end();
  started_ = false;
  connected_ = false;
}

bool AtorchSppClient::recycleRadio() {
  const SppRecycleKind kind = SppRecyclePolicy::kindForFailStreak(connectFailStreak_);
  if (kind == SppRecycleKind::Hard) {
    Serial.printf("SPP recycle HARD (fail streak %u)\n",
                  static_cast<unsigned>(connectFailStreak_));
    stopSerialBt();
    AtorchSppHardReset::deinitController();
  } else {
    Serial.println("SPP recycle soft (end/begin)");
    stopSerialBt();
    delay(350);
  }
  needsRecycle_ = false;
  const bool started = beginAsMaster("XT369P_GW");
  if (!started) {
    needsRecycle_ = true;
  }
  return started;
}

bool AtorchSppClient::beginAsMaster(const char* localName) {
  if (started_) {
    return true;
  }
  const char* name = (localName && localName[0]) ? localName : "XT369P_GW";
  if (!serialBt_.begin(name, true)) {
    util::copyCString(lastError_, sizeof(lastError_), "bt_begin_failed");
    return false;
  }
  started_ = true;
  applyClassicTxPower();
  util::copyCString(lastError_, sizeof(lastError_), "");
  return true;
}

template <typename Attempt>
bool AtorchSppClient::connectReliable(Attempt attempt, const char* failToken) {
  if (needsRecycle_ && !recycleRadio()) {
    ++connectFailStreak_;
    util::copyCString(lastError_, sizeof(lastError_), "spp_recycle_failed");
    return false;
  }
  if (!started_ && !beginAsMaster("XT369P_GW")) {
    ++connectFailStreak_;
    return false;
  }
  // One connect attempt per poller tick. Escalate soft→hard across ticks via streak.
  if (!attempt()) {
    needsRecycle_ = true;
    ++connectFailStreak_;
    connected_ = false;
    util::copyCString(lastError_, sizeof(lastError_), failToken);
    return false;
  }
  needsRecycle_ = false;
  connectFailStreak_ = 0;
  connected_ = true;
  parser_.reset();
  util::copyCString(lastError_, sizeof(lastError_), "");
  return true;
}

bool AtorchSppClient::connectAddress(const char* btAddress) {
  uint8_t addr[6] = {};
  if (!parseBtAddress(btAddress, addr)) {
    util::copyCString(lastError_, sizeof(lastError_), "bad_bt_address");
    connected_ = false;
    return false;
  }
  if (looksLikeBogusAddress(addr)) {
    util::copyCString(lastError_, sizeof(lastError_), "bogus_bt_address");
    connected_ = false;
    return false;
  }
  Serial.printf("SPP connect address %02X:%02X:%02X:%02X:%02X:%02X\n", addr[0], addr[1], addr[2],
                addr[3], addr[4], addr[5]);
  const bool ok = connectReliable(
      [&]() {
        serialBt_.disconnect();
        return serialBt_.connect(addr);
      },
      "spp_connect_failed");
  if (ok) {
    std::snprintf(peerAddress_, sizeof(peerAddress_), "%02X:%02X:%02X:%02X:%02X:%02X", addr[0],
                  addr[1], addr[2], addr[3], addr[4], addr[5]);
  }
  return ok;
}

bool AtorchSppClient::connectName(const char* remoteName) {
  const char* name = (remoteName && remoteName[0]) ? remoteName : "XT369P_SPP";
  Serial.printf("SPP connect by name '%s' (inquiry)\n", name);
  const bool ok =
      connectReliable([&]() { return serialBt_.connect(String(name)); }, "spp_connect_name_failed");
  if (ok) {
    util::copyCString(peerAddress_, sizeof(peerAddress_), name);
  }
  return ok;
}

bool AtorchSppClient::discoverAndConnect(const char* remoteName, uint32_t timeoutMs) {
  if (needsRecycle_ && !recycleRadio()) {
    ++connectFailStreak_;
    return false;
  }
  if (!started_ && !beginAsMaster("XT369P_GW")) {
    ++connectFailStreak_;
    return false;
  }
  const char* name = (remoteName && remoteName[0]) ? remoteName : "XT369P_SPP";
  const int timeout = timeoutMs < 3000 ? 3000 : static_cast<int>(timeoutMs);
  Serial.printf("BT inquiry %d ms for '%s'...\n", timeout, name);

  BTScanResults* results = serialBt_.discover(timeout);
  if (results == nullptr) {
    util::copyCString(lastError_, sizeof(lastError_), "bt_discover_failed");
    connected_ = false;
    needsRecycle_ = true;
    ++connectFailStreak_;
    return false;
  }

  const int count = results->getCount();
  Serial.printf("BT inquiry found %d device(s)\n", count);
  int matchIndex = -1;
  for (int i = 0; i < count; ++i) {
    BTAdvertisedDevice* device = results->getDevice(i);
    if (device == nullptr) {
      continue;
    }
    const std::string deviceName = device->haveName() ? device->getName() : std::string("(no-name)");
    const BTAddress address = device->getAddress();
    Serial.printf("  [%d] %s  %s\n", i, address.toString().c_str(), deviceName.c_str());
    if (matchIndex < 0 && device->haveName() && strcasecmp(deviceName.c_str(), name) == 0) {
      matchIndex = i;
    }
  }

  if (matchIndex < 0) {
    util::copyCString(lastError_, sizeof(lastError_), "spp_name_not_found");
    connected_ = false;
    ++connectFailStreak_;
    return false;
  }

  BTAdvertisedDevice* match = results->getDevice(matchIndex);
  const BTAddress address = match->getAddress();
  util::copyCString(peerAddress_, sizeof(peerAddress_), address.toString().c_str());
  Serial.printf("SPP connecting to discovered %s (%s)\n", peerAddress_, name);
  return connectReliable([&]() { return serialBt_.connect(address); }, "spp_connect_failed");
}

void AtorchSppClient::disconnect() {
  if (started_) {
    serialBt_.disconnect();
  }
  connected_ = false;
  parser_.reset();
}

bool AtorchSppClient::isConnected() const {
  return connected_;
}

bool AtorchSppClient::poll(WattmeterTelemetry& out) {
  if (!connected_ || !serialBt_.connected()) {
    if (connected_) {
      needsRecycle_ = true;
      Serial.println("SPP link dropped");
    }
    connected_ = false;
    return false;
  }
  uint8_t chunk[128];
  bool produced = false;
  while (serialBt_.available() > 0) {
    const int n = serialBt_.readBytes(chunk, sizeof(chunk));
    if (n <= 0) {
      break;
    }
    if (parser_.feed(chunk, static_cast<size_t>(n), out, millis())) {
      produced = true;
    }
  }
  return produced;
}

bool AtorchSppClient::sendCommand(MeterCommand command) {
  if (!connected_ || !serialBt_.connected()) {
    if (connected_) {
      needsRecycle_ = true;
    }
    connected_ = false;
    util::copyCString(lastError_, sizeof(lastError_), "spp_not_connected");
    return false;
  }
  uint8_t frame[AtorchCommands::kFrameLen] = {};
  if (!AtorchCommands::encode(command, frame)) {
    util::copyCString(lastError_, sizeof(lastError_), "bad_command");
    return false;
  }
  const size_t written = serialBt_.write(frame, AtorchCommands::kFrameLen);
  if (written != AtorchCommands::kFrameLen) {
    util::copyCString(lastError_, sizeof(lastError_), "spp_write_failed");
    return false;
  }
  util::copyCString(lastError_, sizeof(lastError_), "");
  return true;
}

const char* AtorchSppClient::lastError() const {
  return lastError_;
}

const char* AtorchSppClient::peerAddress() const {
  return peerAddress_;
}

}  // namespace xt369p::meter
