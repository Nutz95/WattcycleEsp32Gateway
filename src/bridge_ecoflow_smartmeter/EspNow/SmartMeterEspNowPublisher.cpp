#include "bridge_ecoflow_smartmeter/EspNow/SmartMeterEspNowPublisher.h"

#include "EspNow/EcoFlowSmartMeterEspNowProtocol.h"
#include "Util/MacAddress.h"
#include "Util/SafeCopy.h"

#include <Arduino.h>
#include <WiFi.h>
#include <cstring>
#include <esp_now.h>
#include <esp_wifi.h>

namespace ecoflow_smartmeter::espnow_tx {

uint8_t SmartMeterEspNowPublisher::resolveChannel(const char* wifiSsid,
                                                  uint8_t fixedChannel) const {
  if (fixedChannel >= 1 && fixedChannel <= 13) {
    Serial.printf("[efsm-espnow] channel from ESPNOW_CHANNEL=%u\n", fixedChannel);
    return fixedChannel;
  }
  if (wifiSsid == nullptr || wifiSsid[0] == '\0') {
    Serial.println(F("[efsm-espnow] no WIFI_SSID — ch=1"));
    return 1;
  }
  const int n = WiFi.scanNetworks(false, true);
  uint8_t channel = 1;
  for (int i = 0; i < n; ++i) {
    if (WiFi.SSID(i) == wifiSsid) {
      channel = static_cast<uint8_t>(WiFi.channel(i));
      Serial.printf("[efsm-espnow] SSID scan ch=%u\n", channel);
      break;
    }
  }
  WiFi.scanDelete();
  return channel;
}

bool SmartMeterEspNowPublisher::initRadio(const char* wifiSsid, uint8_t fixedChannel) {
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.disconnect(false, false);
  WiFi.setSleep(WIFI_PS_MIN_MODEM);
  WiFi.setTxPower(WIFI_POWER_5dBm);
  Serial.printf("[efsm-espnow] STA MAC %s (set ESPNOW_SMARTMETER_BRIDGE_MAC on hub)\n",
                WiFi.macAddress().c_str());

  delay(100);
  channel_ = resolveChannel(wifiSsid, fixedChannel);
  if (esp_wifi_set_channel(channel_, WIFI_SECOND_CHAN_NONE) != ESP_OK) {
    util::copyCString(lastError_, sizeof(lastError_), "set_channel_failed");
    return false;
  }
  if (esp_now_init() != ESP_OK) {
    util::copyCString(lastError_, sizeof(lastError_), "esp_now_init_failed");
    return false;
  }
  return true;
}

bool SmartMeterEspNowPublisher::addPeer(const char* pmk) {
  if (encrypt_) {
    uint8_t key[ecoflow_smartmeter_bridge::kPmkBytes] = {};
    std::memcpy(key, pmk, ecoflow_smartmeter_bridge::kPmkBytes);
    if (esp_now_set_pmk(key) != ESP_OK) {
      util::copyCString(lastError_, sizeof(lastError_), "esp_now_set_pmk_failed");
      return false;
    }
  }

  esp_now_peer_info_t peer = {};
  std::memcpy(peer.peer_addr, peerMac_, 6);
  peer.channel = channel_;
  peer.ifidx = WIFI_IF_STA;
  peer.encrypt = encrypt_;
  if (encrypt_) {
    std::memcpy(peer.lmk, pmk, ecoflow_smartmeter_bridge::kPmkBytes);
  }
  if (esp_now_is_peer_exist(peerMac_)) {
    esp_now_del_peer(peerMac_);
  }
  if (esp_now_add_peer(&peer) != ESP_OK) {
    util::copyCString(lastError_, sizeof(lastError_), "esp_now_add_peer_failed");
    return false;
  }
  return true;
}

bool SmartMeterEspNowPublisher::begin(const char* wifiSsid, const char* peerMac,
                                      uint8_t fixedChannel, const char* pmk) {
  ready_ = false;
  channel_ = 0;
  lastError_[0] = '\0';
  if (!util::parseMacAddress(peerMac, peerMac_)) {
    util::copyCString(lastError_, sizeof(lastError_), "bad_peer_mac");
    return false;
  }
  encrypt_ = pmk != nullptr && std::strlen(pmk) >= ecoflow_smartmeter_bridge::kPmkBytes;
  if (!initRadio(wifiSsid, fixedChannel) || !addPeer(pmk)) {
    return false;
  }
  ready_ = true;
  Serial.printf("[efsm-espnow] peer ready ch=%u enc=%u\n", channel_, encrypt_ ? 1u : 0u);
  return true;
}

bool SmartMeterEspNowPublisher::isReady() const {
  return ready_;
}

void SmartMeterEspNowPublisher::publish(const models::SmartMeterTelemetry& telemetry,
                                        bool bleConnected, bool bleAuthenticated,
                                        uint32_t telemetryCount, const char* lastError,
                                        const ecoflow::esp_sys::EspHealthSnapshot& health) {
  if (!ready_) {
    return;
  }

  ecoflow_smartmeter_bridge::EspNowPacketV1 packet{};
  packet.magic = ecoflow_smartmeter_bridge::kMagic;
  packet.version = ecoflow_smartmeter_bridge::kVersion;
  packet.flags = 0;
  if (bleConnected) {
    packet.flags |= ecoflow_smartmeter_bridge::kFlagBleConnected;
  }
  if (bleAuthenticated && telemetry.powerValid) {
    packet.flags |= ecoflow_smartmeter_bridge::kFlagTelemetryValid;
  }
  if (encrypt_) {
    packet.flags |= ecoflow_smartmeter_bridge::kFlagEncrypted;
  }
  packet.flags |= ecoflow_smartmeter_bridge::kFlagBridgeEspValid;
  if (telemetry.energyValid) {
    packet.flags |= ecoflow_smartmeter_bridge::kFlagEnergyValid;
  }
  packet.gridPowerW = telemetry.gridPowerW;
  packet.gridEnergyWh = telemetry.gridEnergyWh;
  packet.seq = ++seq_;
  packet.telemetryCount = telemetryCount;
  util::copyCString(packet.lastError, sizeof(packet.lastError), lastError != nullptr ? lastError : "");
  packet.cpu0Percent = health.cpuCore0Percent;
  packet.cpu1Percent = health.cpuCore1Percent;
  packet.chipTempDc = static_cast<int16_t>(health.chipTemperatureC * 10.0f);
  packet.heapKb = static_cast<uint16_t>(ESP.getFreeHeap() / 1024U);
  packet.uptimeSec = millis() / 1000U;

  const esp_err_t err = esp_now_send(peerMac_, reinterpret_cast<const uint8_t*>(&packet),
                                     ecoflow_smartmeter_bridge::kPacketSize);
  if (err != ESP_OK) {
    Serial.printf("[efsm-espnow] send failed %d\n", static_cast<int>(err));
  }
}

const char* SmartMeterEspNowPublisher::lastError() const {
  return lastError_;
}

}  // namespace ecoflow_smartmeter::espnow_tx
