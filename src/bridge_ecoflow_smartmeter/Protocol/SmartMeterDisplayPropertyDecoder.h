#pragma once

#include "bridge_ecoflow_smartmeter/Models/SmartMeterTelemetry.h"
#include "EcoFlow/Protocol/ProtoFieldView.h"

#include <cstddef>
#include <cstdint>

namespace ecoflow_smartmeter::protocol {

/// Merges bk622 `DisplayPropertyUpload` fields used by ES81 / Dual CT Smart Meter.
class SmartMeterDisplayPropertyDecoder {
 public:
  /// pow_get_sys_grid (float watts, +import / −export).
  static constexpr uint32_t kPowGetSysGrid = 515;
  /// grid_connection_power (float watts).
  static constexpr uint32_t kGridConnectionPower = 616;
  /// grid_connection_sta (PANEL_GRID_* enum as varint).
  static constexpr uint32_t kGridConnectionSta = 619;
  /// Nested GridConnectionDataRecord (energy counters).
  static constexpr uint32_t kGridConnectionDataRecord = 773;
  /// today_active inside GridConnectionDataRecord (Wh float).
  static constexpr uint32_t kRecordTodayActive = 4;

  static constexpr float kI16AbsMax = 32000.0f;
  static constexpr int16_t kI16Clamp = 32000;

  /// Clears merged snapshot.
  void reset();
  /// Merge one protobuf payload; returns true if watched fields changed.
  bool merge(const uint8_t* payload, size_t length, models::SmartMeterTelemetry& out);

 private:
  static bool onField(const ecoflow::protocol::ProtoFieldView& field, void* user);
  static bool onRecordField(const ecoflow::protocol::ProtoFieldView& field, void* user);
  void applyField(const ecoflow::protocol::ProtoFieldView& field);
  void applyRecordField(const ecoflow::protocol::ProtoFieldView& field);
  static int16_t wattsToI16(float watts);

  models::SmartMeterTelemetry snapshot_{};
  bool dirty_ = false;
};

}  // namespace ecoflow_smartmeter::protocol
