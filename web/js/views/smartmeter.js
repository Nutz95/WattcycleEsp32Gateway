(function (global) {
  function fmt(value, suffix, digits) {
    if (value === undefined || value === null || Number.isNaN(value)) {
      return "--" + (suffix ? " " + suffix : "");
    }
    return Number(value).toFixed(digits) + (suffix ? " " + suffix : "");
  }

  function setLink(id, ok, label) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label;
    el.className = ok ? "ok" : "bad";
  }

  function smartMeterSummary(espNowUp, sm) {
    if (!espNowUp) {
      return "No ESP-NOW link from Smart Meter bridge";
    }
    if (!sm.bleConnected) {
      return "Bridge up — Smart Meter BLE down";
    }
    if (!sm.powerValid) {
      return "Bridge up — waiting for grid frames";
    }
    return "Live Dual CT via ESP-NOW";
  }

  function fillSmartMeterStatus(sm, espNowUp, meterLive) {
    const gridEl = document.getElementById("smartMeterPageGrid");
    if (gridEl) {
      gridEl.textContent = sm.powerValid ? fmt(sm.gridPowerW, "W", 0) : "-- W";
    }
    const summary = document.getElementById("smartMeterPageSummary");
    if (summary) {
      summary.textContent = smartMeterSummary(espNowUp, sm);
    }
    setLink("smartMeterPageLink", meterLive, meterLive ? "fresh" : espNowUp ? "no BLE" : "stale");
    setLink(
      "smartMeterPageBle",
      meterLive,
      espNowUp ? (sm.bleConnected ? "up" : "down") : "no link"
    );
    const encEl = document.getElementById("smartMeterPageEnc");
    if (encEl) {
      const encrypted = !!sm.espNowEncrypted;
      encEl.textContent = espNowUp || encrypted ? (encrypted ? "secured" : "plaintext") : "--";
      encEl.className = encrypted ? "ok" : (espNowUp ? "warn" : "bad");
    }
  }

  function fillSmartMeterMetrics(sm) {
    const energyEl = document.getElementById("smartMeterPageEnergy");
    if (energyEl) {
      energyEl.textContent = sm.energyValid ? fmt(sm.gridEnergyWh, "Wh", 0) : "-- Wh";
    }
    const seqEl = document.getElementById("smartMeterPageSeq");
    if (seqEl) {
      seqEl.textContent = sm.seq != null ? String(sm.seq) : "--";
    }
    const telEl = document.getElementById("smartMeterPageTel");
    if (telEl) {
      telEl.textContent = sm.telemetryCount != null ? String(sm.telemetryCount) : "--";
    }
    const errEl = document.getElementById("smartMeterPageErr");
    if (errEl) {
      errEl.textContent = sm.error || "none";
    }
  }

  function smartMeterSamples(smartHistory) {
    if (Array.isArray(smartHistory)) {
      return smartHistory;
    }
    if (
      global.WattcycleGuest &&
      global.WattcycleGuest.allows &&
      !global.WattcycleGuest.allows("smartmeter")
    ) {
      return [];
    }
    return global.WattcycleSmartMeterHistory ? global.WattcycleSmartMeterHistory.all() : [];
  }

  function renderSmartMeter(data, smartHistory) {
    const sm = data.smartMeter || {};
    const espNowUp = !!sm.linkFresh || !!(data.gateway && data.gateway.smartMeterLink);
    const meterLive = espNowUp && !!sm.bleConnected;
    fillSmartMeterStatus(sm, espNowUp, meterLive);
    fillSmartMeterMetrics(sm);
    if (global.WattcycleHistoryCharts && global.WattcycleHistoryCharts.paintSmartMeter) {
      global.WattcycleHistoryCharts.paintSmartMeter(smartMeterSamples(smartHistory));
    }
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.smartmeter = renderSmartMeter;
})(window);
