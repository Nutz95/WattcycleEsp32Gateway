(function (global) {
  let deviceInfo = null;
  let deviceFetchStarted = false;
  let lastBleAddress = "";

  function setLink(id, ok, label) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label || (ok ? "ok" : "down");
    el.className = ok ? "ok" : "bad";
  }

  async function ensureDeviceInfo() {
    if (deviceInfo || deviceFetchStarted) return;
    deviceFetchStarted = true;
    try {
      const res = await fetch("/api/device", { credentials: "same-origin" });
      if (res.ok) {
        deviceInfo = await res.json();
        global.WattcycleDevice = deviceInfo;
      }
    } catch (err) {
      deviceFetchStarted = false;
    }
  }

  function applyHubIdentity(esp) {
    const role = deviceInfo && deviceInfo.role;
    const p4 = role === "p4_hub";
    const title = document.getElementById("hubGatewayTitle");
    if (title) {
      title.textContent = p4 ? "ESP32-P4 + C6 hub" : role === "m5_hub" ? "M5Stack hub" : "This hub";
    }
    const mcu = document.getElementById("hubMcu");
    if (mcu) {
      mcu.textContent = p4 ? "ESP32-P4" : role === "m5_hub" ? "ESP32 (M5Stack)" : "--";
    }
    const row = document.getElementById("c6HeapGatewayRow");
    if (row) row.hidden = !p4;
    const heap = document.getElementById("c6HeapGateway");
    if (heap) {
      const kb = esp && esp.c6HeapKb;
      heap.textContent = kb == null ? "--" : kb + " KB";
    }
  }

  function renderGateway(data) {
    ensureDeviceInfo();
    applyHubIdentity(data.esp || {});
    const gateway = data.gateway || {};
    const product = data.product || {};
    const solar = data.solar || {};

    setLink("wifi", gateway.wifi, gateway.ip || (gateway.wifi ? "ok" : "down"));
    const port = deviceInfo && Number(deviceInfo.webPort);
    document.getElementById("webPort").textContent = port > 0 ? String(port) : "--";
    document.getElementById("hubError").textContent = gateway.error || "none";

    const ntpEl = document.getElementById("gatewayNtp");
    if (ntpEl) {
      const ntpOk = !!(gateway.ntp || (deviceInfo && deviceInfo.ntp));
      ntpEl.textContent = (gateway.ntp !== undefined || deviceInfo)
        ? (ntpOk ? "synced" : "pending")
        : "--";
      ntpEl.className = ntpOk ? "ok" : "bad";
    }
    const ecoflowMacEl = document.getElementById("ecoflowBridgeMac");
    const smartMacEl = document.getElementById("smartMeterBridgeMac");
    if (deviceInfo) {
      document.getElementById("hubStaMac").textContent = deviceInfo.hubStaMac || "--";
      document.getElementById("bmsBridgeMac").textContent = deviceInfo.bmsBridgeMac || "--";
      document.getElementById("xtBridgeMac").textContent = deviceInfo.xtBridgeMac || "--";
      if (ecoflowMacEl) {
        ecoflowMacEl.textContent = deviceInfo.ecoflowBridgeMac || "--";
      }
      if (smartMacEl) {
        smartMacEl.textContent = deviceInfo.smartMeterBridgeMac || "--";
      }
    } else {
      if (ecoflowMacEl) ecoflowMacEl.textContent = "--";
      if (smartMacEl) smartMacEl.textContent = "--";
    }

    const bleLive = !!gateway.telemetryFresh;
    setLink(
      "ble",
      bleLive && !!gateway.ble,
      bleLive ? (gateway.ble ? "connected" : "down") : "no link"
    );
    const bleAddress = gateway.bleAddress || "";
    if (bleAddress) {
      lastBleAddress = bleAddress;
    }
    document.getElementById("bleAddress").textContent = bleAddress || lastBleAddress || "--";
    const bmsEncrypted = !!gateway.bmsEncrypted;
    setLink(
      "bmsEnc",
      bleLive && bmsEncrypted,
      bleLive ? (bmsEncrypted ? "secured (PMK)" : "plaintext") : "--"
    );
    const guestView = !!(global.WattcycleAuth && global.WattcycleAuth.guest);
    document.getElementById("fw").textContent = product.fw || "--";
    document.getElementById("mfr").textContent = guestView ? "--" : (product.mfr || "--");
    document.getElementById("sn").textContent = guestView ? "--" : (product.sn || "--");

    setLink("solarLink", gateway.solarLink, gateway.solarLink ? "fresh" : "stale/down");
    const encrypted = !!(solar.espNowEncrypted || gateway.espNowEncrypted);
    const encLabel = gateway.solarLink || encrypted
      ? (encrypted ? "secured (PMK)" : "plaintext")
      : "--";
    setLink("espNowEnc", encrypted, encLabel);
    if (!encrypted && (gateway.solarLink || solar.target)) {
      document.getElementById("espNowEnc").className = "warn";
    }
    const solarLive = !!gateway.solarLink;
    setLink(
      "solarSppGw",
      solarLive && !!gateway.spp,
      solarLive ? (gateway.spp ? "connected" : "down") : "no link"
    );
    document.getElementById("solarTarget").textContent = solar.target || "--";
    document.getElementById("solarError").textContent = solar.error || "none";

    const eco = data.ecoflow || {};
    const ecoLink = !!(gateway.ecoflowLink || eco.linkFresh);
    setLink("ecoflowLinkGw", ecoLink, ecoLink ? "fresh" : "stale/down");
    const ecoEncrypted = !!eco.espNowEncrypted;
    const ecoEncLabel = ecoLink || ecoEncrypted
      ? (ecoEncrypted ? "secured (PMK)" : "plaintext")
      : "--";
    setLink("ecoflowEncGw", ecoEncrypted, ecoEncLabel);
    if (!ecoEncrypted && ecoLink) {
      const encEl = document.getElementById("ecoflowEncGw");
      if (encEl) encEl.className = "warn";
    }
    setLink(
      "ecoflowBleGw",
      ecoLink && !!eco.bleConnected,
      ecoLink ? (eco.bleConnected ? "connected" : "down") : "no link"
    );
    const ecoErr = document.getElementById("ecoflowError");
    if (ecoErr) ecoErr.textContent = eco.error || "none";

    const sm = data.smartMeter || {};
    const smLink = !!(gateway.smartMeterLink || sm.linkFresh);
    setLink("smartMeterLinkGw", smLink, smLink ? "fresh" : "stale/down");
    const smEncrypted = !!sm.espNowEncrypted;
    const smEncLabel = smLink || smEncrypted
      ? (smEncrypted ? "secured (PMK)" : "plaintext")
      : "--";
    setLink("smartMeterEncGw", smEncrypted, smEncLabel);
    if (!smEncrypted && smLink) {
      const encEl = document.getElementById("smartMeterEncGw");
      if (encEl) encEl.className = "warn";
    }
    setLink(
      "smartMeterBleGw",
      smLink && !!sm.bleConnected,
      smLink ? (sm.bleConnected ? "connected" : "down") : "no link"
    );
    const smGrid = document.getElementById("smartMeterGridGw");
    if (smGrid) {
      smGrid.textContent = sm.powerValid
        ? Math.round(Number(sm.gridPowerW)) + " W"
        : "-- W";
      smGrid.className = smLink && sm.powerValid ? "ok" : "bad";
    }
    const smErr = document.getElementById("smartMeterError");
    if (smErr) smErr.textContent = sm.error || "none";
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.gateway = renderGateway;
})(window);
