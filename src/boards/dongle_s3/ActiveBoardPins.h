#pragma once

// Dongle S3 board variant (exactly one):
//   -DBOARD_DONGLE_POCKET=1   → Pocket-Dongle-S3-0.96 clone (default for BMS/EcoFlow bridges)
//   -DBOARD_DONGLE_LILYGO=1   → official LilyGO T-Dongle-S3
#if defined(BOARD_DONGLE_LILYGO)
#include "boards/dongle_s3/PinsLilygoOfficial.h"
#else
#include "boards/dongle_s3/PinsPocketClone096.h"
#endif
