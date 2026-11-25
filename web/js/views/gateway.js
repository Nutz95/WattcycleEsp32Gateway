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

  function paintSmartMeterGw(gateway, sm) {
    const espNowUp = !!(gateway.smartMeterLink || sm.linkFresh);
    const meterLive = espNowUp && !!sm.bleConnected;
    setLink(
      "smartMeterLinkGw",
      meterLive,
      meterLive ? "fresh" : espNowUp ? "bridge/no BLE" : "stale/down"
    );
    const smEncrypted = !!sm.espNowEncrypted;
    const smEncLabel = espNowUp || smEncrypted
      ? (smEncrypted ? "secured (PMK)" : "plaintext")
      : "--";
    setLink("smartMeterEncGw", smEncrypted, smEncLabel);
    if (!smEncrypted && espNowUp) {
      const encEl = document.getElementById("smartMeterEncGw");
      if (encEl) encEl.className = "warn";
    }
    setLink(
      "smartMeterBleGw",
      meterLive,
      espNowUp ? (sm.bleConnected ? "connected" : "down") : "no link"
    );
    const smGrid = document.getElementById("smartMeterGridGw");
    if (smGrid) {
      smGrid.textContent = sm.powerValid
        ? Math.round(Number(sm.gridPowerW)) + " W"
        : "-- W";
      smGrid.className = meterLive && sm.powerValid ? "ok" : "bad";
    }
    const smErr = document.getElementById("smartMeterError");
    if (smErr) smErr.textContent = sm.error || "none";
  }

  function paintAc5000Gw(gateway, ac) {
    const acLink = !!(gateway.ac5000Link || ac.linkFresh);
    setLink("ac5000LinkGw", acLink, acLink ? "fresh" : "stale/down");
    const acBatt = document.getElementById("ac5000BattGw");
    if (acBatt) {
      acBatt.textContent = ac.meterValid
        ? Math.round(Number(ac.batteryPowerW)) + " W"
        : "-- W";
      acBatt.className = acLink && ac.meterValid ? "ok" : "bad";
    }
    const acSoc = document.getElementById("ac5000SocGw");
    if (acSoc) {
      acSoc.textContent = ac.meterValid ? String(ac.socPercent) + " %" : "--";
      acSoc.className = acLink && ac.meterValid ? "ok" : "bad";
    }
    const acErr = document.getElementById("ac5000Error");
    if (acErr) acErr.textContent = ac.error || "none";
  }

  function paintPeerMacs() {
    const ecoflowMacEl = document.getElementById("ecoflowBridgeMac");
    const smartMacEl = document.getElementById("smartMeterBridgeMac");
    if (!deviceInfo) {
      if (ecoflowMacEl) ecoflowMacEl.textContent = "--";
      if (smartMacEl) smartMacEl.textContent = "--";
      return;
    }
    document.getElementById("hubStaMac").textContent = deviceInfo.hubStaMac || "--";
    document.getElementById("bmsBridgeMac").textContent = deviceInfo.bmsBridgeMac || "--";
    document.getElementById("xtBridgeMac").textContent = deviceInfo.xtBridgeMac || "--";
    if (ecoflowMacEl) ecoflowMacEl.textContent = deviceInfo.ecoflowBridgeMac || "--";
    if (smartMacEl) smartMacEl.textContent = deviceInfo.smartMeterBridgeMac || "--";
  }

  function paintSolarGw(gateway, solar) {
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
  }

  function paintEcoflowGw(gateway, eco) {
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
  }

  function renderGateway(data) {
    ensureDeviceInfo();
    applyHubIdentity(data.esp || {});
    const gateway = data.gateway || {};
    const product = data.product || {};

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
    paintPeerMacs();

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

    paintSolarGw(gateway, data.solar || {});
    paintEcoflowGw(gateway, data.ecoflow || {});
    paintSmartMeterGw(gateway, data.smartMeter || {});
    paintAc5000Gw(gateway, data.ac5000 || {});
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.gateway = renderGateway;
})(window);
