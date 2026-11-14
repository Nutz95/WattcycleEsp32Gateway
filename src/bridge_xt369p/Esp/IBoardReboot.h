#pragma once

namespace xt369p::esp_board {

/// MCU reboot port (composition root wires the ESP-IDF adapter).
class IBoardReboot {
 public:
  virtual ~IBoardReboot() = default;
  /// Restart the chip. On device this does not return.
  virtual void restart() = 0;
};

}  // namespace xt369p::esp_board
