#include "Telemetry/InMemoryTelemetryStore.h"

#include "Util/SafeCopy.h"

#include <cstring>

namespace wattcycle::telemetry {

void InMemoryTelemetryStore::lock() const {
  mutex_.lock();
}

void InMemoryTelemetryStore::unlock() const {
  mutex_.unlock();
}

void InMemoryTelemetryStore::updateBattery(const bms::BatteryTelemetry& telemetry) {
  lock();
  battery_ = telemetry;
  unlock();
}

void InMemoryTelemetryStore::updateProduct(const bms::ProductInfo& product) {
  lock();
  product_ = product;
  unlock();
}

void InMemoryTelemetryStore::updateWarnings(const bms::WarningFlags& warnings) {
  lock();
  warnings_ = warnings;
  unlock();
}

void InMemoryTelemetryStore::updateSolar(const SolarBridgeTelemetry& solar) {
  lock();
  solar_ = solar;
  unlock();
}

void InMemoryTelemetryStore::updateEcoFlow(const EcoFlowBridgeTelemetry& ecoflow) {
  lock();
  ecoflow_ = ecoflow;
  unlock();
}

void InMemoryTelemetryStore::updateSmartMeter(const SmartMeterBridgeTelemetry& smartMeter) {
  lock();
  smartMeter_ = smartMeter;
  unlock();
}

void InMemoryTelemetryStore::updateAc5000(const Ac5000Telemetry& ac5000) {
  lock();
  ac5000_ = ac5000;
  unlock();
}

void InMemoryTelemetryStore::setWifiState(bool connected, const char* ipAddress) {
  lock();
  status_.wifiConnected = connected;
  wattcycle::util::copyCString(status_.wifiIp, sizeof(status_.wifiIp), ipAddress);
  unlock();
}

void InMemoryTelemetryStore::setNtpSynced(bool synced) {
  lock();
  status_.ntpSynced = synced;
  if (!synced) {
    status_.localDate[0] = '\0';
    status_.localTime[0] = '\0';
  }
  unlock();
}

void InMemoryTelemetryStore::setLocalClock(const char* dateDdMmYyyy, const char* timeHhMm) {
  lock();
  wattcycle::util::copyCString(status_.localDate, sizeof(status_.localDate), dateDdMmYyyy);
  wattcycle::util::copyCString(status_.localTime, sizeof(status_.localTime), timeHhMm);
  unlock();
}

void InMemoryTelemetryStore::setWebPort(uint16_t port) {
  lock();
  status_.webPort = port;
  unlock();
}

void InMemoryTelemetryStore::setBleState(bool connected, const char* address,
                                         const char* error) {
  lock();
  status_.bleConnected = connected;
  // Empty address means "keep previous" — telemetry frames must not wipe product MAC.
  if (address != nullptr && address[0] != '\0') {
    wattcycle::util::copyCString(status_.bleAddress, sizeof(status_.bleAddress), address);
  }
  if (error != nullptr) {
    wattcycle::util::copyCString(status_.lastError, sizeof(status_.lastError), error);
  }
  unlock();
}

void InMemoryTelemetryStore::setTelemetryFresh(bool fresh) {
  lock();
  status_.telemetryFresh = fresh;
  unlock();
}

void InMemoryTelemetryStore::setBmsLink(bool telemetryFresh, bool bleConnected) {
  lock();
  status_.telemetryFresh = telemetryFresh;
  status_.bleConnected = bleConnected;
  unlock();
}

void InMemoryTelemetryStore::updateEspHealth(const EspHealth& health) {
  lock();
  espHealth_ = health;
  unlock();
}

void InMemoryTelemetryStore::updateBmsBridgeHealth(const EspHealth& health, bool valid) {
  lock();
  bmsBridgeHealth_ = health;
  bmsBridgeHealthValid_ = valid;
  unlock();
}

void InMemoryTelemetryStore::setBmsEspNowEncrypted(bool encrypted) {
  lock();
  status_.bmsEspNowEncrypted = encrypted;
  unlock();
}

bms::BatteryTelemetry InMemoryTelemetryStore::battery() const {
  lock();
  const bms::BatteryTelemetry copy = battery_;
  unlock();
  return copy;
}

bms::ProductInfo InMemoryTelemetryStore::product() const {
  lock();
  const bms::ProductInfo copy = product_;
  unlock();
  return copy;
}

bms::WarningFlags InMemoryTelemetryStore::warnings() const {
  lock();
  const bms::WarningFlags copy = warnings_;
  unlock();
  return copy;
}

SolarBridgeTelemetry InMemoryTelemetryStore::solar() const {
  lock();
  const SolarBridgeTelemetry copy = solar_;
  unlock();
  return copy;
}

EcoFlowBridgeTelemetry InMemoryTelemetryStore::ecoflow() const {
  lock();
  const EcoFlowBridgeTelemetry copy = ecoflow_;
  unlock();
  return copy;
}

SmartMeterBridgeTelemetry InMemoryTelemetryStore::smartMeter() const {
  lock();
  const SmartMeterBridgeTelemetry copy = smartMeter_;
  unlock();
  return copy;
}

Ac5000Telemetry InMemoryTelemetryStore::ac5000() const {
  lock();
  const Ac5000Telemetry copy = ac5000_;
  unlock();
  return copy;
}

GatewayStatus InMemoryTelemetryStore::status() const {
  lock();
  const GatewayStatus copy = status_;
  unlock();
  return copy;
}

EspHealth InMemoryTelemetryStore::espHealth() const {
  lock();
  const EspHealth copy = espHealth_;
  unlock();
  return copy;
}

EspHealth InMemoryTelemetryStore::bmsBridgeHealth() const {
  lock();
  const EspHealth copy = bmsBridgeHealth_;
  unlock();
  return copy;
}

bool InMemoryTelemetryStore::bmsBridgeHealthValid() const {
  lock();
  const bool valid = bmsBridgeHealthValid_;
  unlock();
  return valid;
}

}  // namespace wattcycle::telemetry
