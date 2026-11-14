#include "Esp/EspBoardReboot.h"

#include <esp_system.h>

namespace xt369p::esp_board {

void EspBoardReboot::restart() {
  esp_restart();
}

}  // namespace xt369p::esp_board
