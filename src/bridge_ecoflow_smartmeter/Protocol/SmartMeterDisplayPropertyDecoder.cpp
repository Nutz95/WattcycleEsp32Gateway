#include "bridge_ecoflow_smartmeter/Protocol/SmartMeterDisplayPropertyDecoder.h"

#include "EcoFlow/Protocol/EcoFlowProtobuf.h"
#include "EcoFlow/Protocol/ProtoWireType.h"

#include <cmath>

namespace ecoflow_smartmeter::protocol {
namespace {

using ecoflow::protocol::EcoFlowProtobuf;
using ecoflow::protocol::ProtoFieldView;
using ecoflow::protocol::ProtoWireType;

}  // namespace

void SmartMeterDisplayPropertyDecoder::reset() {
  snapshot_ = models::SmartMeterTelemetry{};
  dirty_ = false;
}

int16_t SmartMeterDisplayPropertyDecoder::wattsToI16(float watts) {
  if (watts > kI16AbsMax) {
    return kI16Clamp;
  }
  if (watts < -kI16AbsMax) {
    return static_cast<int16_t>(-kI16Clamp);
  }
  const float rounded = watts >= 0.0f ? (watts + 0.5f) : (watts - 0.5f);
  return static_cast<int16_t>(rounded);
}

bool SmartMeterDisplayPropertyDecoder::onField(const ProtoFieldView& field, void* user) {
  auto* self = static_cast<SmartMeterDisplayPropertyDecoder*>(user);
  if (self != nullptr) {
    self->applyField(field);
  }
  return true;
}

bool SmartMeterDisplayPropertyDecoder::onRecordField(const ProtoFieldView& field, void* user) {
  auto* self = static_cast<SmartMeterDisplayPropertyDecoder*>(user);
  if (self != nullptr) {
    self->applyRecordField(field);
  }
  return true;
}

void SmartMeterDisplayPropertyDecoder::applyRecordField(const ProtoFieldView& field) {
  if (field.number != kRecordTodayActive || field.wireType != ProtoWireType::Fixed32) {
    return;
  }
  if (!std::isfinite(field.float32) || field.float32 < 0.0f) {
    return;
  }
  snapshot_.gridEnergyWh = static_cast<uint32_t>(field.float32 + 0.5f);
  snapshot_.energyValid = true;
  dirty_ = true;
}

void SmartMeterDisplayPropertyDecoder::applyField(const ProtoFieldView& field) {
  if (field.number == kPowGetSysGrid && field.wireType == ProtoWireType::Fixed32) {
    snapshot_.gridPowerW = wattsToI16(field.float32);
    snapshot_.powerValid = true;
    dirty_ = true;
    return;
  }
  if (field.number == kGridConnectionPower && field.wireType == ProtoWireType::Fixed32) {
    // Prefer dedicated grid_connection_power when present (overrides sys_grid).
    snapshot_.gridPowerW = wattsToI16(field.float32);
    snapshot_.powerValid = true;
    dirty_ = true;
    return;
  }
  if (field.number == kGridConnectionDataRecord && field.wireType == ProtoWireType::LengthDelimited &&
      field.bytes != nullptr && field.bytesLength > 0) {
    EcoFlowProtobuf::walk(field.bytes, field.bytesLength, onRecordField, this);
  }
}

bool SmartMeterDisplayPropertyDecoder::merge(const uint8_t* payload, size_t length,
                                             models::SmartMeterTelemetry& out) {
  if (payload == nullptr || length == 0) {
    return false;
  }
  dirty_ = false;
  if (!EcoFlowProtobuf::walk(payload, length, onField, this)) {
    return false;
  }
  if (!dirty_) {
    return false;
  }
  out = snapshot_;
  return true;
}

}  // namespace ecoflow_smartmeter::protocol
