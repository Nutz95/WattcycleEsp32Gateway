(function (global) {
  function drawChart(canvasId, series, options) {
    global.WattcycleCharts.drawSeries(document.getElementById(canvasId), series, options);
  }

  function seriesFrom(historyApi, samples, defs) {
    return defs.map(function (def) {
      const row = {
        name: def.name,
        points: historyApi.toPoints(samples, def.key),
      };
      if (def.color) row.color = def.color;
      return row;
    });
  }

  function paintPack(pack, lastTotalAh) {
    const hist = global.WattcycleHistory;
    drawChart(
      "chartVoltage",
      seriesFrom(hist, pack, [{ name: "V", key: "v", color: "#60a5fa" }]),
      { unit: "V", yDigits: 2 }
    );
    drawChart(
      "chartCurrent",
      seriesFrom(hist, pack, [{ name: "I", key: "i" }]),
      {
        unit: "A",
        yDigits: 2,
        signed: true,
        legend: "+ charge / − discharge",
        positiveColor: "#3ecf8e",
        negativeColor: "#ff6b6b",
      }
    );
    drawChart(
      "chartPower",
      seriesFrom(hist, pack, [{ name: "P", key: "p" }]),
      {
        unit: "W",
        yDigits: 0,
        signed: true,
        legend: "+ charge / − discharge",
        positiveColor: "#f0b429",
        negativeColor: "#ff6b6b",
      }
    );
    const capacityGuides = [];
    if (lastTotalAh > 0) {
      capacityGuides.push(
        { v: lastTotalAh * 0.1, label: "10%", color: "rgba(255,107,107,0.7)" },
        { v: lastTotalAh * 0.9, label: "90%", color: "rgba(240,180,41,0.7)" }
      );
    }
    drawChart(
      "chartCapacity",
      seriesFrom(hist, pack, [{ name: "Ah", key: "ah", color: "#c084fc" }]),
      { unit: "Ah", yDigits: 1, guides: capacityGuides }
    );
    drawChart(
      "chartTemps",
      seriesFrom(hist, pack, [
        { name: "MOS", key: "mos", color: "#fb7185" },
        { name: "PCB", key: "pcb", color: "#38bdf8" },
      ]),
      { legend: "MOS / PCB", unit: "°C", yDigits: 1 }
    );
  }

  function paintSolar(solar) {
    const hist = global.WattcycleSolarHistory;
    const charts = [
      {
        id: "chartHistSolarVoltage",
        defs: [{ name: "V", key: "v", color: "#60a5fa" }],
        opts: { unit: "V", yDigits: 2 },
      },
      {
        id: "chartHistSolarCurrent",
        defs: [{ name: "I", key: "i", color: "#3ecf8e" }],
        opts: { unit: "A", yDigits: 3 },
      },
      {
        id: "chartHistSolarPower",
        defs: [{ name: "P", key: "p", color: "#f0b429" }],
        opts: { unit: "W", yDigits: 1 },
      },
      {
        id: "chartHistSolarEnergy",
        defs: [{ name: "Wh", key: "wh", color: "#c084fc" }],
        opts: { unit: "Wh", yDigits: 3 },
      },
      {
        id: "chartHistSolarCapacity",
        defs: [{ name: "Ah", key: "ah", color: "#38bdf8" }],
        opts: { unit: "Ah", yDigits: 3 },
      },
    ];
    charts.forEach(function (chart) {
      drawChart(chart.id, seriesFrom(hist, solar, chart.defs), chart.opts);
    });
  }

  function paintEco(ecoHist) {
    const hist = global.WattcycleEcoflowHistory;
    const charts = [
      {
        id: "chartHistEcoSoc",
        defs: [{ name: "SoC", key: "soc", color: "#3ecf8e" }],
        opts: { unit: "%", yDigits: 0 },
      },
      {
        id: "chartHistEcoAcOut",
        defs: [{ name: "AC out", key: "acOut", color: "#f0b429" }],
        opts: { unit: "W", yDigits: 0 },
      },
      {
        id: "chartHistEcoAcIn",
        defs: [{ name: "AC in", key: "acIn", color: "#60a5fa" }],
        opts: { unit: "W", yDigits: 0 },
      },
      {
        id: "chartHistEcoDcOut",
        defs: [{ name: "DC", key: "dcOut", color: "#c084fc" }],
        opts: { unit: "W", yDigits: 0 },
      },
      {
        id: "chartHistEcoUsbOut",
        defs: [{ name: "USB", key: "usbOut", color: "#38bdf8" }],
        opts: { unit: "W", yDigits: 0 },
      },
    ];
    charts.forEach(function (chart) {
      drawChart(chart.id, seriesFrom(hist, ecoHist, chart.defs), chart.opts);
    });
  }

  function paintSmartMeter(smartHist) {
    const hist = global.WattcycleSmartMeterHistory;
    drawChart(
      "chartHistSmPower",
      seriesFrom(hist, smartHist, [{ name: "Grid", key: "p", color: "#60a5fa" }]),
      {
        unit: "W",
        yDigits: 0,
        signed: true,
        legend: "+ import / − export",
        positiveColor: "#f0b429",
        negativeColor: "#3ecf8e",
      }
    );
    drawChart(
      "chartHistSmEnergy",
      seriesFrom(hist, smartHist, [{ name: "Wh", key: "wh", color: "#c084fc" }]),
      { unit: "Wh", yDigits: 0 }
    );
    drawChart(
      "chartSmPagePower",
      seriesFrom(hist, smartHist, [{ name: "Grid", key: "p", color: "#60a5fa" }]),
      {
        unit: "W",
        yDigits: 0,
        signed: true,
        legend: "+ import / − export",
        positiveColor: "#f0b429",
        negativeColor: "#3ecf8e",
      }
    );
    drawChart(
      "chartSmPageEnergy",
      seriesFrom(hist, smartHist, [{ name: "Wh", key: "wh", color: "#c084fc" }]),
      { unit: "Wh", yDigits: 0 }
    );
  }

  global.WattcycleHistoryCharts = {
    paintPack: paintPack,
    paintSolar: paintSolar,
    paintEco: paintEco,
    paintSmartMeter: paintSmartMeter,
  };
})(window);
