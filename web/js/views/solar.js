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

  function pickToday(liveToday, historyDelta) {
    const live = Number(liveToday);
    const hist = Number(historyDelta);
    const liveOk = Number.isFinite(live) && live > 0;
    const histOk = Number.isFinite(hist) && hist > 0;
    if (liveOk && histOk) {
      return Math.max(live, hist);
    }
    if (liveOk) {
      return live;
    }
    if (histOk) {
      return hist;
    }
    if (Number.isFinite(live) && live === 0 && histOk) {
      return hist;
    }
    if (Number.isFinite(live)) {
      return live;
    }
    return histOk ? hist : liveToday;
  }

  function historyTodayDelta(history, key) {
    const api = global.WattcycleSolarHistory;
    if (api && api.dayDeltaToday) {
      return api.dayDeltaToday(history, key);
    }
    return null;
  }

  async function sendCommand(command) {
    const status = document.getElementById("solarCmdStatus");
    if (status) status.textContent = "Sending…";
    try {
      const response = await fetch("/api/solar/command", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: command })
      });
      const body = await response.json().catch(function () { return {}; });
      if (!response.ok) {
        throw new Error(body.error || ("HTTP " + response.status));
      }
      if (status) status.textContent = "Sent " + command;
    } catch (error) {
      if (status) status.textContent = "Failed: " + error.message;
    }
  }

  function bindCommands() {
    document.querySelectorAll("[data-solar-cmd]").forEach(function (button) {
      if (button.dataset.bound === "1") return;
      button.dataset.bound = "1";
      button.addEventListener("click", function () {
        sendCommand(button.getAttribute("data-solar-cmd"));
      });
    });
  }

  function fillEnergyMetrics(solar, solarHistory) {
    const todayWh = pickToday(solar.energyWhToday, historyTodayDelta(solarHistory, "wh"));
    const todayAh = pickToday(solar.capacityAhToday, historyTodayDelta(solarHistory, "ah"));
    document.getElementById("solarPageVoltage").textContent = fmt(solar.voltage, "V", 2);
    document.getElementById("solarPageCurrent").textContent = fmt(solar.current, "A", 3);
    document.getElementById("solarPagePowerMetric").textContent = fmt(solar.power, "W", 2);
    document.getElementById("solarPageEnergyToday").textContent = fmt(todayWh, "Wh", 3);
    document.getElementById("solarPageCapacityToday").textContent = fmt(todayAh, "Ah", 3);
    document.getElementById("solarPageEnergy").textContent = fmt(solar.energyWh, "Wh", 3);
    document.getElementById("solarPageCapacity").textContent = fmt(solar.capacityAh, "Ah", 3);
    document.getElementById("solarPageTemp").textContent = fmt(solar.tempC, "°C", 1);
  }

  function paintSolarHeader(solar, solarLink, sppOk) {
    document.getElementById("solarPagePower").textContent = solar.valid
      ? fmt(solar.power, "W", 2)
      : "-- W";
    document.getElementById("solarPageSummary").textContent = solarLink
      ? (solar.valid ? "Live XT369P via ESP-NOW" : "Bridge up — waiting for meter")
      : "No ESP-NOW link";
    setLink("solarPageLink", solarLink, solarLink ? "fresh" : "stale");
    setLink(
      "solarPageSpp",
      solarLink && sppOk,
      solarLink ? (sppOk ? "connected" : "down") : "no link"
    );
    const encrypted = !!solar.espNowEncrypted;
    const encEl = document.getElementById("solarPageEnc");
    if (encEl) {
      encEl.textContent = solarLink || encrypted
        ? (encrypted ? "secured" : "plaintext")
        : "--";
      encEl.className = encrypted ? "ok" : (solarLink ? "warn" : "bad");
    }
  }

  function paintSolarCharts(solarHistory) {
    const hist = global.WattcycleSolarHistory;
    global.WattcycleCharts.drawSeries(
      document.getElementById("chartSolarVoltage"),
      [{ name: "V", color: "#60a5fa", points: hist.toPoints(solarHistory, "v") }],
      { unit: "V", yDigits: 2 }
    );
    global.WattcycleCharts.drawSeries(
      document.getElementById("chartSolarCurrent"),
      [{ name: "I", color: "#3ecf8e", points: hist.toPoints(solarHistory, "i") }],
      { unit: "A", yDigits: 3 }
    );
    global.WattcycleCharts.drawSeries(
      document.getElementById("chartSolarPower"),
      [{ name: "P", color: "#f0b429", points: hist.toPoints(solarHistory, "p") }],
      { unit: "W", yDigits: 2 }
    );
    global.WattcycleCharts.drawSeries(
      document.getElementById("chartSolarEnergy"),
      [{ name: "Wh today", color: "#c084fc", points: hist.toDayDeltaPoints(solarHistory, "wh") }],
      { unit: "Wh", yDigits: 3, legend: "UTC day (resets at midnight)" }
    );
    global.WattcycleCharts.drawSeries(
      document.getElementById("chartSolarCapacity"),
      [{ name: "Ah today", color: "#38bdf8", points: hist.toDayDeltaPoints(solarHistory, "ah") }],
      { unit: "Ah", yDigits: 3, legend: "UTC day (resets at midnight)" }
    );
  }

  function renderSolar(data, solarHistory) {
    bindCommands();
    const solar = data.solar || {};
    const solarLink = !!(data.gateway && data.gateway.solarLink);
    const sppOk = !!(data.gateway && data.gateway.spp);
    paintSolarHeader(solar, solarLink, sppOk);
    fillEnergyMetrics(solar, solarHistory);
    paintSolarCharts(solarHistory);
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.solar = renderSolar;
})(window);
