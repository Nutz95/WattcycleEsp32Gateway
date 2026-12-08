(function (global) {
  let lastArgs = null;
  let plugsCurveBound = false;

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function fmtWh(wh) {
    if (!Number.isFinite(wh)) return "—";
    if (Math.abs(wh) >= 1000) return (wh / 1000).toFixed(2) + " kWh";
    return wh.toFixed(0) + " Wh";
  }

  function fmtCost(cost, currency) {
    if (!Number.isFinite(cost)) return "—";
    return cost.toFixed(2) + " " + (currency || "EUR");
  }

  function setFigureVisible(id, visible) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    const figure = canvas.closest("figure");
    if (figure) figure.hidden = !visible;
  }

  function showPlugsCurveChecked() {
    const el = document.getElementById("repSmShowPlugsCurve");
    return !!(el && el.checked);
  }

  function bindPlugsCurveToggle() {
    if (plugsCurveBound) return;
    const el = document.getElementById("repSmShowPlugsCurve");
    if (!el) return;
    plugsCurveBound = true;
    el.addEventListener("change", function () {
      if (lastArgs) render(lastArgs);
    });
  }

  function emptyTotals() {
    return {
      smImportWh: NaN,
      smHp: NaN,
      smHc: NaN,
      hcResidual: NaN,
      hpSurplus: NaN,
      shiftSavings: NaN,
      exportWh: NaN,
      exportOppCost: NaN,
      days: [],
    };
  }

  function paintMetrics(totals, ledger, blocked, currency) {
    const bill = ledger && Number.isFinite(ledger.billCost) ? ledger.billCost : NaN;
    setText("repSmImportWh", blocked ? "—" : fmtWh(totals.smImportWh));
    setText("repSmImportCost", blocked ? "—" : fmtCost(bill, currency));
    setText("repSmHpWh", blocked ? "—" : fmtWh(totals.smHp));
    setText("repSmHcWh", blocked ? "—" : fmtWh(totals.smHc));
    setText("repSmHcResidual", blocked ? "—" : fmtWh(totals.hcResidual));
    setText("repSmHpSurplus", blocked ? "—" : fmtWh(totals.hpSurplus));
    setText(
      "repSmShiftSavings",
      blocked ? "—" : fmtCost(totals.shiftSavings, currency)
    );
    setText("repSmExportWh", blocked ? "—" : fmtWh(totals.exportWh));
    setText(
      "repSmExportOpp",
      blocked ? "—" : fmtCost(totals.exportOppCost, currency) + " (0 € paid)"
    );
  }

  function daySeriesList(packDay, plugDays, includePlugs) {
    const series = [
      {
        name: "SM",
        color: "#38bdf8",
        signed: true,
        points: global.WattcycleReportsSmBands.daySignedPoints(packDay),
      },
    ];
    if (!includePlugs || !global.WattcycleReportsSmPlugsPower) return series;
    const plugDay = global.WattcycleReportsSmPlugsPower.plugDayForDate(
      plugDays,
      packDay && packDay.date
    );
    const plugPoints = global.WattcycleReportsSmPlugsPower.totalPowerPoints(plugDay);
    if (plugPoints.length) {
      series.push({
        name: "Plugs Σ",
        color: "#f0b429",
        points: plugPoints,
      });
    }
    return series;
  }

  function paintDayCurve(packDays, plugDays) {
    const day = packDays.filter(Boolean)[0];
    const includePlugs = showPlugsCurveChecked();
    if (global.WattcycleCharts && global.WattcycleCharts.drawSeries) {
      global.WattcycleCharts.drawSeries(
        document.getElementById("chartRepSmDayPower"),
        daySeriesList(day, plugDays, includePlugs),
        {
          unit: "W",
          yDigits: 0,
          legend: day ? "Smart Meter " + day.date + " (UTC)" : "Smart Meter day",
        }
      );
    }
    setText(
      "repSmHint",
      includePlugs
        ? "Day: SM vs plugs Σ. Gap plugs>SM = local/batteries (same idea as HP surplus on period bars)."
        : "Day curve: +W import / −W export. Enable plugs Σ to see battery/local share vs grid."
    );
  }

  function paintImportBars(totals, periodId) {
    const importCats = global.WattcycleReportsSmDelta.buildImportCategories(
      totals.days,
      periodId
    );
    const importWh = importCats.map(function (cat) {
      const v = cat.values || {};
      return (v.HP || 0) + (v.HC || 0) + (v.other || 0);
    });
    const cumul = global.WattcycleReportsCumulative
      ? global.WattcycleReportsCumulative.cumulativePositive(importWh)
      : [];
    global.WattcycleReportsBars.drawCategoryBars(
      document.getElementById("chartRepSmImportBars"),
      importCats,
      {
        bands: ["HP", "HC", "other"],
        bandColors: global.WattcycleReportsBandColors.hpHcOther,
        legend: true,
        valueLabels: importCats.length <= 16,
        emptyLabel: "No Smart Meter import samples",
        overlay: { values: cumul, color: "#c084fc", label: "Cumul" },
      }
    );
  }

  function paintDeltaBars(totals, periodId) {
    const deltaCats = global.WattcycleReportsSmDelta.buildDeltaCategories(
      totals.days,
      periodId
    );
    global.WattcycleReportsBars.drawCategoryBars(
      document.getElementById("chartRepSmDeltaBars"),
      deltaCats,
      {
        bands: ["HC residual", "HP surplus"],
        bandColors: {
          "HC residual": "#94a3b8",
          "HP surplus": "#3ecf8e",
        },
        legend: true,
        valueLabels: deltaCats.length <= 16,
        emptyLabel: "No SM / plugs delta",
      }
    );
  }

  function paintExportBars(totals, periodId) {
    const exportCats = global.WattcycleReportsSmDelta.buildExportCategories(
      totals.days,
      periodId
    );
    global.WattcycleReportsBars.drawCategoryBars(
      document.getElementById("chartRepSmExportBars"),
      exportCats,
      {
        bands: ["Export"],
        bandColors: { Export: "#fb7185" },
        legend: true,
        valueLabels: exportCats.length <= 16,
        emptyLabel: "No SM export (surinjection)",
      }
    );
  }

  function paintPeriodCharts(totals, periodId) {
    paintImportBars(totals, periodId);
    paintDeltaBars(totals, periodId);
    paintExportBars(totals, periodId);
    setText(
      "repSmHint",
      "Hover bars for HP/HC split. HP surplus = plugs HP − SM HP (local/batteries). " +
        "SM Wh from meter counter (not sparse power×Δt). Export = don gratuit (0 €)."
    );
  }

  function setPeriodFigures(isDay) {
    setFigureVisible("chartRepSmImportBars", !isDay);
    setFigureVisible("chartRepSmDeltaBars", !isDay);
    setFigureVisible("chartRepSmExportBars", !isDay);
    setFigureVisible("chartRepSmDayPower", isDay);
  }

  function render(args) {
    lastArgs = args;
    bindPlugsCurveToggle();
    const packDays = args.packDays || [];
    const plugDays = args.plugDays || [];
    const config = args.pricingConfig;
    const periodId = args.periodId || "month";
    const blocked = args.blocked;
    const currency = args.currency || "EUR";
    const streamSince =
      args.streamSinceYmd ||
      global.WattcycleReportsStreamFeedSince.earliestSmartMeterDay(packDays);
    const isDay = periodId === "day";
    setPeriodFigures(isDay);

    if (blocked || !config) {
      paintMetrics(emptyTotals(), null, true, currency);
      setText("repSmHint", "Costing blocked: " + (blocked || "no tariff"));
      return;
    }

    const totals = global.WattcycleReportsSmDelta.periodDelta(
      packDays,
      plugDays,
      config,
      streamSince
    );
    paintMetrics(totals, args.ledger || null, false, currency);
    if (isDay) {
      paintDayCurve(packDays, plugDays);
      return;
    }
    paintPeriodCharts(totals, periodId);
  }

  global.WattcycleReportsSmartMeterCharts = {
    render: render,
  };
})(window);
