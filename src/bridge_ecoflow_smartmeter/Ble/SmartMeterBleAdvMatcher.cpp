#include "bridge_ecoflow_smartmeter/Ble/SmartMeterBleAdvMatcher.h"

#include <cstdio>
#include <cstring>

namespace ecoflow_smartmeter::ble {
namespace {

constexpr uint16_t kEcoflowMfgId = 0xB5B5;

bool extractEcoflowSerial(const NimBLEAdvertisedDevice& device, char* outSn, size_t outSnBytes) {
  if (outSn == nullptr || outSnBytes < 5) {
    return false;
  }
  outSn[0] = '\0';
  if (!device.haveManufacturerData()) {
    return false;
  }

  const std::string raw = device.getManufacturerData();
  if (raw.size() < 3) {
    return false;
  }

  const auto* bytes = reinterpret_cast<const uint8_t*>(raw.data());
  const size_t length = raw.size();
  // NimBLE may include company ID as the first two LE bytes of the payload.
  size_t payloadOffset = 0;
  if (length >= 2) {
    const uint16_t company = static_cast<uint16_t>(bytes[0] | (bytes[1] << 8));
    if (company == kEcoflowMfgId) {
      payloadOffset = 2;
    }
  }
  if (payloadOffset == 0 && length >= 1) {
    // Bleak-style: dict value already stripped company id; SN at [1:17].
    payloadOffset = 0;
  }

  // Payload layout from RE: [flags?][16-byte ASCII SN]…
  size_t snOffset = payloadOffset + 1;
  if (snOffset + 4 > length) {
    snOffset = payloadOffset;
  }
  if (snOffset + 4 > length) {
    return false;
  }

  const size_t snLen = (length - snOffset) >= 16 ? 16 : (length - snOffset);
  for (size_t i = 0; i < snLen; ++i) {
    const char ch = static_cast<char>(bytes[snOffset + i]);
    if (ch < 32 || ch > 126) {
      outSn[i] = '\0';
      break;
    }
    outSn[i] = ch;
    outSn[i + 1] = '\0';
  }
  return outSn[0] != '\0';
}

bool serialLooksLikeSmartMeter(const char* sn) {
  if (sn == nullptr || sn[0] == '\0') {
    return false;
  }
  if (strncmp(sn, "ES81", 4) == 0) {
    return true;
  }
  if (strstr(sn, "877609") != nullptr) {
    return true;
  }
  return false;
}

bool nameLooksLikeSmartMeter(const char* name) {
  if (name == nullptr || name[0] == '\0') {
    return false;
  }
  // Do NOT match bare "EF-ES*" — AC5000 can also advertise EF-ES22… (false HIT).
  if (strncmp(name, "EF-ES81", 7) == 0) {
    return true;
  }
  if (strncmp(name, "EF-ES877609", 11) == 0) {
    return true;
  }
  if (strstr(name, "877609") != nullptr) {
    return true;
  }
  if (strstr(name, "ES81") != nullptr) {
    return true;
  }
  return false;
}

}  // namespace

bool isSmartMeterAdvertisement(const NimBLEAdvertisedDevice& device, char* outSn,
                               size_t outSnBytes) {
  char sn[20] = {};
  const bool haveSn = extractEcoflowSerial(device, sn, sizeof(sn));
  if (haveSn && outSn != nullptr && outSnBytes > 0) {
    std::snprintf(outSn, outSnBytes, "%s", sn);
  } else if (outSn != nullptr && outSnBytes > 0) {
    outSn[0] = '\0';
  }

  const std::string nameStd = device.getName();
  // Serial ES81 is authoritative; name is secondary (EF-ES81… / …877609 only).
  if (haveSn && serialLooksLikeSmartMeter(sn)) {
    return true;
  }
  if (nameLooksLikeSmartMeter(nameStd.c_str())) {
    return true;
  }
  return false;
}

void formatAdvertisementLabel(const NimBLEAdvertisedDevice& device, char* outLabel,
                              size_t outLabelBytes) {
  if (outLabel == nullptr || outLabelBytes == 0) {
    return;
  }
  const std::string nameStd = device.getName();
  char sn[20] = {};
  const bool haveSn = extractEcoflowSerial(device, sn, sizeof(sn));
  if (haveSn) {
    if (!nameStd.empty()) {
      std::snprintf(outLabel, outLabelBytes, "%s/%s", nameStd.c_str(), sn);
    } else {
      std::snprintf(outLabel, outLabelBytes, "EF:%s", sn);
    }
    return;
  }
  if (!nameStd.empty()) {
    std::snprintf(outLabel, outLabelBytes, "%s", nameStd.c_str());
    return;
  }
  if (device.haveManufacturerData()) {
    const std::string raw = device.getManufacturerData();
    uint16_t company = 0;
    if (raw.size() >= 2) {
      const auto* bytes = reinterpret_cast<const uint8_t*>(raw.data());
      company = static_cast<uint16_t>(bytes[0] | (bytes[1] << 8));
    }
    std::snprintf(outLabel, outLabelBytes, "mfg:0x%04X/%uB", company,
                  static_cast<unsigned>(raw.size()));
    return;
  }
  std::snprintf(outLabel, outLabelBytes, "(no-name)");
}

}  // namespace ecoflow_smartmeter::ble
