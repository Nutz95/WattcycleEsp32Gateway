(function (global) {
  let bound = false;
  let loading = false;
  let tariffConfig = null;
  let lastFlow = null;
  let lastPlugs = null;
  let lastEcoCost = null;
  let lastEcoMonthBars = null;
  let lastPeriodId = "month";
  let lastPackDays = null;
  let lastPlugDays = null;
  let lastStreamSinceYmd = null;
  let lastDayCount = 0;
  let activePanel = "flow";
  let tariffEditorDirty = false;
  let repaintingCosts = false;
  let repaintTimer = null;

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
    if (name === "tariffs" && tariffEditorDirty) {
      mountTariffEditor();
      tariffEditorDirty = false;
    }
    // Paint the tab chrome first; defer heavy chart/compare work off the click stack.
    global.requestAnimationFrame(function () {
      global.setTimeout(redrawActiveCharts, 0);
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
        lastPeriodId,
        lastEcoMonthBars,
        lastEcoCost
      );
    }
    if (activePanel === "solar" && lastFlow && global.WattcycleReportsSolarCharts) {
      global.WattcycleReportsSolarCharts.renderSolar(lastFlow.roll, lastPeriodId);
    }
    if (activePanel === "smartmeter" && lastPackDays && global.WattcycleReportsSmartMeterCharts) {
      global.WattcycleReportsSmartMeterCharts.render({
        packDays: lastPackDays,
        plugDays: lastPlugDays || [],
        ledger: lastPlugs && lastPlugs.ledger,
        pricingConfig: pricingConfig(),
        periodId: lastPeriodId,
        blocked: pricingBlockedMessage(),
        streamSinceYmd: lastStreamSinceYmd,
        currency: (tariffConfig && tariffConfig.currency) || "EUR",
      });
    }
    if (activePanel === "plugs" && lastPlugs) {
      renderPlugs(lastPlugs.roll, lastPlugs.cost, lastPlugs.ledger);
    }
    if (activePanel === "compare") {
      global.WattcycleReportsComparePanel.render(tariffConfig);
    }
  }

  function renderFlow(roll, cost, ecoCost, ecoMonthBars) {
    lastFlow = { roll: roll, cost: cost };
    lastEcoCost = ecoCost || global.WattcycleReportsCosting.emptyBuckets();
    lastEcoMonthBars = ecoMonthBars || null;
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
        lastPeriodId,
        lastEcoMonthBars,
        lastEcoCost
      );
    }
    if (activePanel === "solar" && global.WattcycleReportsSolarCharts) {
      global.WattcycleReportsSolarCharts.renderSolar(roll, lastPeriodId);
    }
  }

  function renderPlugs(roll, cost, ledger) {
    lastPlugs = { roll: roll, cost: cost, ledger: ledger || null };
    const currency = (tariffConfig && tariffConfig.currency) || "EUR";
    const blocked = pricingBlockedMessage();
    setText("repPlugsTotal", fmtWh(roll.totalWh));
    setText("repPlugsCost", blocked ? "—" : fmtCost(cost.totalCost, currency));
    if (ledger && !blocked) {
      setText("repSmBill", fmtCost(ledger.billCost, currency));
      setText("repGridPlugsCost", fmtCost(ledger.gridPlugs.totalCost, currency));
      setText("repStreamPassCost", fmtCost(ledger.streamPassthrough.totalCost, currency));
      setText("repStreamCredit", fmtCost(ledger.creditCost, currency));
      setText("repStreamSelfWh", fmtWh(ledger.streamSelfWh));
    } else {
      setText("repSmBill", "—");
      setText("repGridPlugsCost", "—");
      setText("repStreamPassCost", "—");
      setText("repStreamCredit", "—");
      setText("repStreamSelfWh", "—");
    }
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
        if (global.WattcycleReportsComparePanel.invalidate) {
          global.WattcycleReportsComparePanel.invalidate();
        }
        // Debounce: Sync hub / field edits must re-cost Flow + Plugs, not only Comparatif.
        scheduleRepaintCosts();
      });
    } catch (err) {
      console.error("tariff editor mount failed", err);
      editorRoot.textContent =
        "Échec de l’éditeur de tarifs : " + (err && err.message ? err.message : "erreur");
    }
  }

  async function loadLocalTariffs() {
    tariffConfig = await global.WattcycleTariffStore.load();
    if (activePanel === "tariffs") {
      mountTariffEditor();
      tariffEditorDirty = false;
    } else {
      tariffEditorDirty = true;
    }
  }

  function scheduleRepaintCosts() {
    if (repaintTimer) {
      global.clearTimeout(repaintTimer);
    }
    repaintTimer = global.setTimeout(function () {
      repaintTimer = null;
      repaintCosts();
    }, 400);
  }

  /// Re-apply current tariffs on the already-loaded period (no CSV re-fetch).
  async function repaintCosts() {
    if (repaintingCosts || loading || !lastPackDays || !lastPlugDays || !tariffConfig) {
      return;
    }
    repaintingCosts = true;
    try {
      if (global.WattcycleReportsComparePanel.invalidate) {
        global.WattcycleReportsComparePanel.invalidate();
      }
      await global.WattcycleReportsPeriodPaint.paintLoadedPeriod(
        periodPaintArgs(lastPackDays, lastPlugDays, lastPeriodId, lastDayCount)
      );
    } finally {
      repaintingCosts = false;
    }
  }

  function applyTariffConfig(next) {
    if (!next) return;
    tariffConfig = next;
    if (activePanel === "tariffs") {
      mountTariffEditor();
      tariffEditorDirty = false;
    } else {
      tariffEditorDirty = true;
    }
    if (global.WattcycleReportsComparePanel.invalidate) {
      global.WattcycleReportsComparePanel.invalidate();
    }
  }

  async function syncHubTariffsBackground(options) {
    const opts = options || {};
    if (!global.WattcycleTariffHubSync || !tariffConfig) {
      return false;
    }
    if (opts.onlyIfNeeded && !global.WattcycleTariffHubSync.needsPull(tariffConfig)) {
      return false;
    }
    try {
      const synced = await global.WattcycleTariffHubSync.pullFromHub(tariffConfig);
      applyTariffConfig(await global.WattcycleTariffStore.saveValidated(synced));
      if (!opts.skipRepaint) {
        await repaintCosts();
      }
      return true;
    } catch (err) {
      // Hub offline / unsigned — keep IndexedDB draft.
      return false;
    }
  }

  async function loadTariffsIntoUi() {
    await loadLocalTariffs();
    if (global.WattcycleTariffClientBootstrap) {
      const saved = await global.WattcycleTariffClientBootstrap.runAfterLogin({ force: true });
      if (saved) applyTariffConfig(saved);
      return;
    }
    await syncHubTariffsBackground({ skipRepaint: true });
  }

  function onTariffsUpdated(next) {
    applyTariffConfig(next);
    if (lastPackDays && lastPlugDays) {
      scheduleRepaintCosts();
    }
  }

  function periodPaintArgs(packDays, plugDays, periodId, dayCount) {
    return {
      packDays: packDays,
      plugDays: plugDays,
      pricingConfig: pricingConfig(),
      blocked: pricingBlockedMessage(),
      periodId: periodId,
      dayCount: dayCount,
      tariffConfig: tariffConfig,
      renderFlow: renderFlow,
      renderPlugs: renderPlugs,
      onCosts: function (costs) {
        lastStreamSinceYmd = costs.streamSinceYmd || null;
      },
      shouldRenderSmartMeter: function () {
        return activePanel === "smartmeter";
      },
      shouldRenderCompare: function () {
        return activePanel === "compare";
      },
    };
  }

  async function paintLoadedRefresh(loaded, periodId, dayCount, totalSteps) {
    lastPeriodId = periodId;
    lastPackDays = loaded.packDays;
    lastPlugDays = loaded.plugDays;
    lastDayCount = dayCount;
    setLoading(
      true,
      totalSteps,
      totalSteps,
      periodId === "year" ? "Costing year (cached complete months)…" : "Costing period…"
    );
    const message = await global.WattcycleReportsPeriodPaint.paintLoadedPeriod(
      periodPaintArgs(loaded.packDays, loaded.plugDays, periodId, dayCount)
    );
    setLoading(false, totalSteps, totalSteps, message);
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
    try {
      const fetchApi = global.WattcycleReportsPeriodFetch;
      const loaded = await global.WattcycleReportsPeriodLoad.loadPeriodDays(
        bounds,
        fetchApi.fetchPackDay,
        fetchApi.fetchPlugDay,
        fetchApi.makeProgressTick(setLoading, totalSteps, fromLabel, toLabel)
      );
      await paintLoadedRefresh(loaded, periodEl.value, bounds.days.length, totalSteps);
    } catch (error) {
      setLoading(false, 0, 1, "Load failed: " + (error && error.message ? error.message : "error"));
    }
  }

  /// Called every time the Reports tab is opened (bind() is once; this re-enters).
  async function onReportsEnter() {
    if (!bound || loading) {
      return;
    }
    const pulled = await syncHubTariffsBackground({ onlyIfNeeded: true });
    if (!pulled && activePanel === "compare") {
      global.WattcycleReportsComparePanel.render(tariffConfig);
    }
  }

  function bind() {
    if (bound) {
      onReportsEnter();
      return;
    }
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
        repaintCosts();
      }
    );
    loadLocalTariffs()
      .then(function () {
        if (global.WattcycleTariffClientBootstrap) {
          return global.WattcycleTariffClientBootstrap.runAfterLogin().then(function (saved) {
            if (saved) applyTariffConfig(saved);
          });
        }
        return syncHubTariffsBackground({ skipRepaint: true });
      })
      .then(function () {
        return refresh();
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
    onTariffsUpdated: onTariffsUpdated,
  };
})(window);
