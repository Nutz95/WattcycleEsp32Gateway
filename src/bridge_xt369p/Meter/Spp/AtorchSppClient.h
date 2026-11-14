#pragma once

#include "Meter/Protocol/AtorchFrameParser.h"
#include "Meter/Spp/ISppMeterClient.h"
#include "Meter/Spp/SppRecycleKind.h"

#include <BluetoothSerial.h>
#include <cstdint>

namespace xt369p::meter {

class AtorchSppClient : public ISppMeterClient {
 public:
  bool beginAsMaster(const char* localName) override;
  bool connectAddress(const char* btAddress) override;
  bool connectName(const char* remoteName) override;
  bool discoverAndConnect(const char* remoteName, uint32_t timeoutMs) override;
  void disconnect() override;
  bool isConnected() const override;
  bool poll(WattmeterTelemetry& out) override;
  bool sendCommand(MeterCommand command) override;
  const char* lastError() const override;
  const char* peerAddress() const override;

 private:
  static bool parseBtAddress(const char* text, uint8_t out[6]);
  static bool looksLikeBogusAddress(const uint8_t addr[6]);
  void applyClassicTxPower();
  void stopSerialBt();
  /// Soft or hard recycle based on consecutive connect-fail streak (one level per call).
  bool recycleRadio();
  template <typename Attempt>
  bool connectReliable(Attempt attempt, const char* failToken);

  BluetoothSerial serialBt_;
  AtorchFrameParser parser_{};
  bool started_ = false;
  bool connected_ = false;
  bool needsRecycle_ = false;
  /// Cleared only on a successful SPP link — not on soft begin success.
  uint8_t connectFailStreak_ = 0;
  char lastError_[64] = {};
  char peerAddress_[18] = {};
};

}  // namespace xt369p::meter
