#pragma once

namespace xt369p::meter {

/// Tear down Bluedroid + Classic controller. Caller re-inits via BluetoothSerial::begin.
class AtorchSppHardReset {
 public:
  /// Best-effort deinit; logs non-OK statuses (already-disabled is fine).
  static void deinitController();
};

}  // namespace xt369p::meter
