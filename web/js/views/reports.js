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
    global.WattcycleReportsPlugTable.fill(
      document.querySelector("#reportsPlugTable tbody"),
      roll,
      cost,
      currency,
      fmtWh,
      fmtCost
    );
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

  function mountTariffEditor() {
    const editorRoot = document.getElementById("reportsTariffEditor");
    if (!editorRoot || !global.WattcycleTariffEditor) {
      return;
    }
    try {
      global.WattcycleTariffEditor.mount(editorRoot, tariffConfig, function (draft) {
        tariffConfig = draft;
      });
    } catch (err) {
      console.error("tariff editor mount failed", err);
      editorRoot.textContent =
        "Échec de l’éditeur de tarifs : " + (err && err.message ? err.message : "erreur");
    }
  }

  async function loadLocalTariffs() {
    tariffConfig = await global.WattcycleTariffStore.load();
    mountTariffEditor();
  }

  async function syncHubTariffsBackground() {
    if (!global.WattcycleTariffHubSync || !tariffConfig) {
      return;
    }
    try {
      const synced = await global.WattcycleTariffHubSync.pullFromHub(tariffConfig);
      tariffConfig = await global.WattcycleTariffStore.saveValidated(synced);
      mountTariffEditor();
      if (lastFlow) {
        renderFlow(lastFlow.roll, lastFlow.cost, lastEcoCost);
      }
      if (lastPlugs) {
        renderPlugs(lastPlugs.roll, lastPlugs.cost);
      }
      global.WattcycleReportsComparePanel.render(tariffConfig);
    } catch (err) {
      // Hub offline / unsigned — keep IndexedDB draft.
    }
  }

  async function loadTariffsIntoUi() {
    await loadLocalTariffs();
    await syncHubTariffsBackground();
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

  function makeProgressTick(totalSteps, fromLabel, toLabel) {
    let doneSteps = 0;
    return function (kind) {
      doneSteps += 1;
      setLoading(
        true,
        doneSteps,
        totalSteps,
        "Loading " +
          kind +
          "… " +
          doneSteps +
          "/" +
          totalSteps +
          " (" +
          fromLabel +
          " → " +
          toLabel +
          ")"
      );
    };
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
    if (global.WattcyclePlugFeeds) {
      await global.WattcyclePlugFeeds.refresh(true);
    }
    const bounds = global.WattcycleReportsPeriod.periodBounds(anchorEl.value, periodEl.value);
    const fromLabel = global.WattcycleDateFormat.ymdToDmy(bounds.from);
    const toLabel = global.WattcycleDateFormat.ymdToDmy(bounds.to);
    const totalSteps = Math.max(1, bounds.days.length * 2);
    setLoading(
      true,
      0,
      totalSteps,
      "Loading " + bounds.days.length + " day(s) " + fromLabel + " → " + toLabel + "…"
    );
    const tick = makeProgressTick(totalSteps, fromLabel, toLabel);
    try {
      const loaded = await global.WattcycleReportsPeriodLoad.loadPeriodDays(
        bounds,
        fetchPackDay,
        fetchPlugDay,
        tick
      );
      lastPeriodId = periodEl.value;
      const message = global.WattcycleReportsPeriodPaint.paintLoadedPeriod({
        packDays: loaded.packDays,
        plugDays: loaded.plugDays,
        pricingConfig: pricingConfig(),
        blocked: pricingBlockedMessage(),
        periodId: periodEl.value,
        dayCount: bounds.days.length,
        tariffConfig: tariffConfig,
        renderFlow: renderFlow,
        renderPlugs: renderPlugs,
      });
      setLoading(false, totalSteps, totalSteps, message);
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
    loadLocalTariffs()
      .then(function () {
        return refresh();
      })
      .then(function () {
        return syncHubTariffsBackground();
      })
      .catch(function (err) {
        setLoading(
          false,
          0,
          1,
          "Prepare failed: " + (err && err.message ? err.message : "error")
        );
      });
  }

  global.WattcycleReports = {
    bind: bind,
    refresh: refresh,
  };
})(window);
