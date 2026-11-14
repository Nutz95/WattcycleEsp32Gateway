(function (global) {
  let bound = false;
  let loading = false;
  let tariffConfig = null;
  let lastFlow = null;
  let lastPlugs = null;
  let lastEcoCost = null;
  let lastPeriodId = "month";
  let activePanel = "flow";

  function pricingConfig() {
    return global.WattcycleTariffStore.costingView(tariffConfig);
  }

  function pricingBlockedMessage() {
    const view = pricingConfig();
    if (view && view.meta && view.meta.mode === "unavailable") {
      return view.meta.reason;
    }
    return null;
  }

  function activatePanel(name) {
    activePanel = name;
    document.querySelectorAll("[data-reports-tab]").forEach(function (tab) {
      tab.classList.toggle("active", tab.getAttribute("data-reports-tab") === name);
    });
    document.querySelectorAll("[data-reports-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-reports-panel") !== name;
    });
    global.requestAnimationFrame(function () {
      global.requestAnimationFrame(redrawActiveCharts);
    });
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

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function bandWh(equip, bandName) {
    return global.WattcycleReportsPlugCharts.bandWh(equip, bandName);
  }

  function bandCost(equip, bandName) {
    if (!equip || !equip.byBand) return 0;
    const target = String(bandName).toUpperCase();
    let total = 0;
    Object.keys(equip.byBand).forEach(function (name) {
      const upper = String(name).toUpperCase();
      if (upper === target || upper.endsWith("-" + target)) {
        total += equip.byBand[name].cost || 0;
      }
    });
    return total;
  }

  function redrawActiveCharts() {
    if (activePanel === "flow" && lastFlow) {
      lastEcoCost = global.WattcycleReportsFlowCharts.renderFlowCharts(
        lastFlow.roll,
        pricingConfig(),
        lastPeriodId
      );
    }
    if (activePanel === "plugs" && lastPlugs) {
      const currency = (tariffConfig && tariffConfig.currency) || "EUR";
      global.WattcycleReportsPlugCharts.render(lastPlugs.roll, lastPlugs.cost, currency);
    }
    if (activePanel === "compare") {
      global.WattcycleReportsComparePanel.render(tariffConfig);
    }
  }

  function renderFlow(roll, cost, ecoCost) {
    lastFlow = { roll: roll, cost: cost };
    lastEcoCost = ecoCost || global.WattcycleReportsCosting.emptyBuckets();
    const currency = (tariffConfig && tariffConfig.currency) || "EUR";
    const blocked = pricingBlockedMessage();
    setText("repPackIn", fmtWh(roll.packInWh));
    setText("repPackOut", fmtWh(roll.packOutWh));
    setText("repSolar", fmtWh(roll.solarWh));
    setText(
      "repSoc",
      Number.isFinite(roll.socMin) && Number.isFinite(roll.socMax)
        ? roll.socMin.toFixed(0) + "% → " + roll.socMax.toFixed(0) + "%"
        : "—"
    );
    setText("repEcoIn", fmtWh(roll.ecoAcInWh));
    setText("repEcoCost", blocked ? "—" : fmtCost(lastEcoCost.totalCost, currency));
    const savings = blocked
      ? {}
      : global.WattcycleReportsCosting.hcVersusHpSavings(pricingConfig(), lastEcoCost);
    setText(
      "repEcoSavings",
      !blocked && Number.isFinite(savings.savings)
        ? fmtCost(savings.savings, currency) + " (HC " + fmtWh(savings.hcWh) + ")"
        : "—"
    );
    setText("repFlowCost", blocked ? "—" : fmtCost(cost.totalCost, currency));
    if (activePanel === "flow") {
      lastEcoCost = global.WattcycleReportsFlowCharts.renderFlowCharts(
        roll,
        pricingConfig(),
        lastPeriodId
      );
    }
  }

  function renderPlugs(roll, cost) {
    lastPlugs = { roll: roll, cost: cost };
    const currency = (tariffConfig && tariffConfig.currency) || "EUR";
    const blocked = pricingBlockedMessage();
    setText("repPlugsTotal", fmtWh(roll.totalWh));
    setText("repPlugsCost", blocked ? "—" : fmtCost(cost.totalCost, currency));
    const savings = blocked
      ? {}
      : global.WattcycleReportsCosting.hcVersusHpSavings(pricingConfig(), cost);
    setText(
      "repPlugsSavings",
      !blocked && Number.isFinite(savings.savings) ? fmtCost(savings.savings, currency) : "—"
    );
    if (activePanel === "plugs") {
      global.WattcycleReportsPlugCharts.render(roll, cost, currency);
    }
    const tbody = document.querySelector("#reportsPlugTable tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    (roll.plugs || []).forEach(function (plug) {
      const equip = cost.byEquipment["plug:" + plug.id] || { wh: 0, cost: 0, byBand: {} };
      const wh = Number.isFinite(equip.wh) && equip.wh > 0 ? equip.wh : plug.wh;
      const avg = wh > 0 ? equip.cost / (wh / 1000) : NaN;
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" +
        (plug.name || plug.id) +
        "</td><td>" +
        fmtWh(wh) +
        "</td><td>" +
        fmtWh(bandWh(equip, "HP")) +
        "</td><td>" +
        fmtWh(bandWh(equip, "HC")) +
        "</td><td>" +
        fmtCost(bandCost(equip, "HP"), currency) +
        "</td><td>" +
        fmtCost(bandCost(equip, "HC"), currency) +
        "</td><td>" +
        fmtCost(equip.cost, currency) +
        "</td><td>" +
        (Number.isFinite(avg) ? avg.toFixed(3) : "—") +
        "</td>";
      tbody.appendChild(tr);
    });
  }

  function setLoading(active, done, total, message) {
    loading = !!active;
    const load = document.getElementById("reportsLoad");
    const progress = document.getElementById("reportsProgress");
    const status = document.getElementById("reportsStatus");
    const refreshBtn = document.getElementById("reportsRefreshBtn");
    if (load) {
      if (active) load.removeAttribute("hidden");
      else load.setAttribute("hidden", "");
    }
    if (refreshBtn) refreshBtn.disabled = !!active;
    if (progress) {
      progress.max = Math.max(1, total || 1);
      progress.value = Math.min(progress.max, done || 0);
    }
    if (status && message) status.textContent = message;
  }

  async function loadTariffsIntoUi() {
    tariffConfig = await global.WattcycleTariffStore.load();
    if (global.WattcycleTariffHubSync) {
      try {
        const synced = await global.WattcycleTariffHubSync.pullFromHub(tariffConfig);
        tariffConfig = await global.WattcycleTariffStore.saveValidated(synced);
      } catch (err) {
        // Hub offline / unsigned — keep IndexedDB draft.
      }
    }
    const editorRoot = document.getElementById("reportsTariffEditor");
    if (editorRoot && global.WattcycleTariffEditor) {
      global.WattcycleTariffEditor.mount(editorRoot, tariffConfig, function (draft) {
        tariffConfig = draft;
      });
    }
  }

  async function fetchPackDay(date) {
    try {
      const csv = await global.WattcycleHistoryDayCache.fetchDayCsv(
        "pack",
        date,
        "/api/history/day"
      );
      return global.WattcycleReportsDayAggregate.aggregatePackDay(csv, date);
    } catch (error) {
      return null;
    }
  }

  async function fetchPlugDay(date) {
    try {
      const csv = await global.WattcycleHistoryDayCache.fetchDayCsv(
        "plugs",
        date,
        "/api/history/plugs/day"
      );
      return global.WattcycleReportsPlugEnergy.aggregatePlugsDay(csv, date);
    } catch (error) {
      return null;
    }
  }

  async function refresh() {
    if (loading) return;
    const periodEl = document.getElementById("reportsPeriod");
    const anchorEl = document.getElementById("reportsAnchor");
    const status = document.getElementById("reportsStatus");
    if (!periodEl || !anchorEl || !anchorEl.value) {
      if (status) status.textContent = "Choose an anchor day.";
      setLoading(false, 0, 1, status ? status.textContent : "");
      return;
    }
    if (!tariffConfig) {
      await loadTariffsIntoUi();
    }
    const bounds = global.WattcycleReportsPeriod.periodBounds(anchorEl.value, periodEl.value);
    const fromLabel = global.WattcycleDateFormat.ymdToDmy(bounds.from);
    const toLabel = global.WattcycleDateFormat.ymdToDmy(bounds.to);
    const totalSteps = Math.max(1, bounds.days.length * 2);
    let doneSteps = 0;
    setLoading(
      true,
      0,
      totalSteps,
      "Loading " + bounds.days.length + " day(s) " + fromLabel + " → " + toLabel + "…"
    );
    function tick(kind) {
      doneSteps += 1;
      setLoading(
        true,
        doneSteps,
        totalSteps,
        "Loading " + kind + "… " + doneSteps + "/" + totalSteps +
          " (" + fromLabel + " → " + toLabel + ")"
      );
    }
    try {
      const packDays = await global.WattcycleReportsPeriod.mapPool(
        bounds.days,
        3,
        async function (date) {
          const day = await fetchPackDay(date);
          tick("pack");
          return day;
        }
      );
      const plugDays = await global.WattcycleReportsPeriod.mapPool(
        bounds.days,
        3,
        async function (date) {
          const day = await fetchPlugDay(date);
          tick("plugs");
          return day;
        }
      );
      const packRoll = global.WattcycleReportsPeriod.sumPackDays(packDays);
      const plugRoll = global.WattcycleReportsPeriod.sumPlugDays(plugDays);
      const flowCost = global.WattcycleReportsCosting.emptyBuckets();
      const ecoCost = global.WattcycleReportsCosting.emptyBuckets();
      const plugCost = global.WattcycleReportsCosting.emptyBuckets();
      const blocked = pricingBlockedMessage();
      if (!blocked) {
        packDays.forEach(function (day) {
          if (!day) return;
          global.WattcycleReportsCosting.mergeBuckets(
            flowCost,
            global.WattcycleReportsCosting.costPackDay(pricingConfig(), day)
          );
          global.WattcycleReportsCosting.mergeBuckets(
            ecoCost,
            global.WattcycleReportsCosting.costEcoDay(pricingConfig(), day)
          );
        });
        plugDays.forEach(function (day) {
          if (!day) return;
          global.WattcycleReportsCosting.mergeBuckets(
            plugCost,
            global.WattcycleReportsCosting.costPlugDay(pricingConfig(), day)
          );
        });
      }
      let pricedWh = 0;
      (plugRoll.plugs || []).forEach(function (plug) {
        const equip = plugCost.byEquipment["plug:" + plug.id];
        if (equip && equip.wh > 0) {
          plug.wh = equip.wh;
        }
        pricedWh += plug.wh || 0;
      });
      plugRoll.totalWh = pricedWh;
      lastPeriodId = periodEl.value;
      global.WattcycleReportsComparePanel.notePeriod(
        plugDays,
        periodEl.value,
        bounds.days.length
      );
      renderFlow(packRoll, flowCost, ecoCost);
      renderPlugs(plugRoll, plugCost);
      global.WattcycleReportsComparePanel.render(tariffConfig);
      const loaded = packDays.filter(Boolean).length;
      const pricingNote = blocked ? " Costing blocked: " + blocked : "";
      setLoading(
        false,
        totalSteps,
        totalSteps,
        "Loaded " + loaded + "/" + bounds.days.length + " pack days; plugs " +
          plugDays.filter(Boolean).length + "/" + bounds.days.length + "." + pricingNote
      );
    } catch (error) {
      setLoading(false, 0, 1, "Load failed: " + (error && error.message ? error.message : "error"));
    }
  }

  function bind() {
    if (bound) return;
    bound = true;
    setLoading(false, 0, 1, "Preparing…");
    const anchor = document.getElementById("reportsAnchor");
    if (anchor && !anchor.value) {
      anchor.value = global.WattcycleHistoryDayCache.utcToday();
    }
    document.querySelectorAll("[data-reports-tab]").forEach(function (tab) {
      tab.addEventListener("click", function () {
        activatePanel(tab.getAttribute("data-reports-tab"));
      });
    });
    const refreshBtn = document.getElementById("reportsRefreshBtn");
    if (refreshBtn) refreshBtn.addEventListener("click", refresh);
    global.WattcycleReportsTariffActions.bindTariffActions(
      function () {
        return tariffConfig;
      },
      function (next) {
        tariffConfig = next;
      },
      function () {
        if (lastFlow) renderFlow(lastFlow.roll, lastFlow.cost, lastEcoCost);
        if (lastPlugs) renderPlugs(lastPlugs.roll, lastPlugs.cost);
        global.WattcycleReportsComparePanel.render(tariffConfig);
      }
    );
    loadTariffsIntoUi().then(function () {
      refresh();
    });
  }

  global.WattcycleReports = {
    bind: bind,
    refresh: refresh,
  };
})(window);
