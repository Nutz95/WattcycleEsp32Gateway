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

  function renderSmartMeter(data, smartHistory) {
    const sm = data.smartMeter || {};
    const link = !!sm.linkFresh || !!(data.gateway && data.gateway.smartMeterLink);

    const gridEl = document.getElementById("smartMeterPageGrid");
    if (gridEl) {
      gridEl.textContent = sm.powerValid ? fmt(sm.gridPowerW, "W", 0) : "-- W";
    }

    const summary = document.getElementById("smartMeterPageSummary");
    if (summary) {
      if (!link) {
        summary.textContent = "No ESP-NOW link from Smart Meter bridge";
      } else if (!sm.powerValid) {
        summary.textContent = "Bridge up — waiting for grid frames";
      } else {
        summary.textContent = "Live Dual CT via ESP-NOW";
      }
    }

    setLink("smartMeterPageLink", link, link ? "fresh" : "stale");
    setLink(
      "smartMeterPageBle",
      link && !!sm.bleConnected,
      link ? (sm.bleConnected ? "up" : "down") : "no link"
    );

    const encEl = document.getElementById("smartMeterPageEnc");
    if (encEl) {
      const encrypted = !!sm.espNowEncrypted;
      encEl.textContent = link || encrypted ? (encrypted ? "secured" : "plaintext") : "--";
      encEl.className = encrypted ? "ok" : (link ? "warn" : "bad");
    }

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

    const samples = Array.isArray(smartHistory)
      ? smartHistory
      : global.WattcycleGuest && global.WattcycleGuest.allows && !global.WattcycleGuest.allows("smartmeter")
        ? []
        : global.WattcycleSmartMeterHistory
          ? global.WattcycleSmartMeterHistory.all()
          : [];
    if (global.WattcycleHistoryCharts && global.WattcycleHistoryCharts.paintSmartMeter) {
      global.WattcycleHistoryCharts.paintSmartMeter(samples);
    }
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.smartmeter = renderSmartMeter;
})(window);
