#include "bridge_ecoflow_smartmeter/Models/SmartMeterGridStore.h"

#include "EcoFlow/Protocol/EcoFlowProtobuf.h"
#include "EcoFlow/Protocol/ProtoFieldView.h"

#include <Arduino.h>

namespace ecoflow_smartmeter::models {
namespace {

using ecoflow::protocol::EcoFlowProtobuf;
using ecoflow::protocol::ProtoFieldView;

struct FieldDumpCtx {
  uint8_t remaining = 12;
};

bool dumpField(const ProtoFieldView& field, void* user) {
  auto* ctx = static_cast<FieldDumpCtx*>(user);
  if (ctx == nullptr || ctx->remaining == 0) {
    return false;
  }
  --ctx->remaining;
  Serial.printf("%u/%u ", static_cast<unsigned>(field.number),
                static_cast<unsigned>(field.wireType));
  return true;
}

}  // namespace

void SmartMeterGridStore::onDisplayUpload(void* user, const uint8_t* payload, size_t length) {
  auto* self = static_cast<SmartMeterGridStore*>(user);
  if (self == nullptr) {
    return;
  }
  self->mergeUpload(payload, length);
}

void SmartMeterGridStore::mergeUpload(const uint8_t* payload, size_t length) {
  SmartMeterTelemetry merged{};
  const bool ok = decoder_.merge(payload, length, merged);
  if (!ok) {
    static uint32_t missLogs = 0;
    if (missLogs < 6u) {
      ++missLogs;
      Serial.printf("[efsm-dec] miss len=%u fields=", static_cast<unsigned>(length));
      FieldDumpCtx ctx{};
      EcoFlowProtobuf::walk(payload, length, dumpField, &ctx);
      Serial.println();
    }
    return;
  }
  std::lock_guard<std::mutex> lock(mutex_);
  telemetry_ = merged;
  ++mergeCount_;
  if ((mergeCount_ % 10u) == 1u) {
    Serial.printf("[efsm-dec] grid=%dW energy=%s%luWh merges=%lu\n",
                  static_cast<int>(telemetry_.gridPowerW), telemetry_.energyValid ? "" : "?",
                  static_cast<unsigned long>(telemetry_.gridEnergyWh),
                  static_cast<unsigned long>(mergeCount_));
  }
}

void SmartMeterGridStore::clear() {
  std::lock_guard<std::mutex> lock(mutex_);
  decoder_.reset();
  telemetry_ = SmartMeterTelemetry{};
  mergeCount_ = 0;
}

SmartMeterTelemetry SmartMeterGridStore::snapshot() const {
  std::lock_guard<std::mutex> lock(mutex_);
  return telemetry_;
}

uint32_t SmartMeterGridStore::mergeCount() const {
  std::lock_guard<std::mutex> lock(mutex_);
  return mergeCount_;
}

}  // namespace ecoflow_smartmeter::models
