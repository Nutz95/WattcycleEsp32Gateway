#pragma once

#include "Esp/IBoardReboot.h"

namespace xt369p::esp_board {

/// `esp_restart()` adapter for stale-SPP recovery.
class EspBoardReboot : public IBoardReboot {
 public:
  void restart() override;
};

}  // namespace xt369p::esp_board
