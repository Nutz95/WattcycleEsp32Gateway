(function (global) {
  let lastTotalAh = 0;
  let bound = false;
  let todayMerged = false;
  let activeDay = "";
  let dayOverlayPack = null;
  let dayOverlaySolar = null;
  let dayOverlayEco = null;
  let dayOverlaySmart = null;
  let loadingDay = false;
  let catalogGeneration = 0;
  let monthFollowsYear = false;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function activateHistoryTab(name) {
    document.querySelectorAll("[data-history-tab]").forEach(function (tab) {
      tab.classList.toggle("active", tab.getAttribute("data-history-tab") === name);
    });
    document.querySelectorAll("[data-history-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-history-panel") !== name;
    });
  }

  function utcDayString(epochMs) {
    const d = new Date(epochMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function parseCsvDay(csv) {
    return global.WattcycleHistoryCsv.parsePackDay(csv);
  }

  function fillSelect(select, values, selected, textOf) {
    select.innerHTML = "";
    values.forEach(function (value) {
      const opt = document.createElement("option");
      opt.value = String(value);
      opt.textContent = textOf(value);
      select.appendChild(opt);
    });
    select.value = String(selected);
  }

  function catalogOf(body) {
    const now = new Date();
    const fallbackYear = now.getUTCFullYear();
    const fallbackMonth = now.getUTCMonth() + 1;
    if (Array.isArray(body.years)) {
      const years = body.years.length ? body.years.slice() : [fallbackYear];
      const months = body.months && body.months.length ? body.months.slice() : [fallbackMonth];
      return {
        year: body.year || fallbackYear,
        month: body.month || fallbackMonth,
        years: years,
        months: months,
        days: body.days || []
      };
    }
    const years = [];
    const months = [];
    (body.days || []).forEach(function (day) {
      const year = Number(String(day).slice(0, 4));
      const month = Number(String(day).slice(5, 7));
      if (years.indexOf(year) < 0) years.push(year);
      if (months.indexOf(month) < 0) months.push(month);
    });
    return {
      year: fallbackYear,
      month: fallbackMonth,
      years: years.length ? years : [fallbackYear],
      months: months.length ? months : [fallbackMonth],
      days: body.days || []
    };
  }

  async function refreshSdDays() {
    const statusEl = document.getElementById("historySdStatus");
    const yearEl = document.getElementById("historyYearSelect");
    const monthEl = document.getElementById("historyMonthSelect");
    const select = document.getElementById("historyDaySelect");
    if (!statusEl || !select) return;
    const generation = catalogGeneration + 1;
    catalogGeneration = generation;
    const params = [];
    if (yearEl && yearEl.value) params.push("year=" + encodeURIComponent(yearEl.value));
    if (!monthFollowsYear && monthEl && monthEl.value) {
      params.push("month=" + encodeURIComponent(monthEl.value));
    }
    monthFollowsYear = false;
    const query = params.length ? "?" + params.join("&") : "";
    try {
      const res = await fetch("/api/history/days" + query, { credentials: "same-origin" });
      if (generation !== catalogGeneration) return;
      if (!res.ok) {
        statusEl.textContent = "SD history unavailable (login / hub offline).";
        return;
      }
      const body = await res.json();
      if (generation !== catalogGeneration) return;
      global.WattcycleDevice = Object.assign({}, global.WattcycleDevice || {}, body);
      const catalog = catalogOf(body);
      if (yearEl) fillSelect(yearEl, catalog.years, catalog.year, function (year) { return String(year); });
      if (monthEl) {
        fillSelect(monthEl, catalog.months, catalog.month, function (month) {
          return MONTHS[month - 1] || String(month);
        });
      }
      statusEl.textContent =
        "NTP " + (body.ntp ? "synced" : "pending") + " · SD " + (body.sd ? "ready" : "missing");
      const current = select.value;
      select.innerHTML = '<option value="">Live + today (localStorage)</option>';
      catalog.days.forEach(function (day) {
        const opt = document.createElement("option");
        opt.value = day;
        opt.textContent = global.WattcycleDateFormat.ymdToDmy(day);
        select.appendChild(opt);
      });
      if (current && catalog.days.indexOf(current) >= 0) select.value = current;

      if (!todayMerged && body.sd) {
        const merged = await loadDayIntoCharts(utcDayString(Date.now()), {
          mergeIntoLive: true,
          selectDay: false,
        });
        if (merged) {
          todayMerged = true;
        }
      }
    } catch (err) {
      if (generation === catalogGeneration) statusEl.textContent = "SD history unreachable.";
    }
  }

  async function downloadDayCsv(date) {
    const statusEl = document.getElementById("historySdStatus");
    const progress = document.getElementById("historyDayProgress");
    if (!date) return null;
    if (progress) {
      progress.hidden = false;
      progress.value = 0;
    }
    const dayLabel = global.WattcycleDateFormat.ymdToDmy(date);
    if (statusEl) statusEl.textContent = "Downloading " + dayLabel + "…";
    try {
      const text = await global.WattcycleHistoryDayCache.fetchDayCsv(
        "pack",
        date,
        "/api/history/day",
        {
          onProgress: function (received, total) {
            if (progress && total > 0) {
              const pct = Math.min(100, Math.round((received / total) * 100));
              progress.value = pct;
              if (statusEl) {
                statusEl.textContent =
                  "Downloading " + dayLabel + "… " + pct + "% (" + Math.round(received / 1024) + " KB)";
              }
            } else if (statusEl) {
              statusEl.textContent =
                "Downloading " + dayLabel + "… " + Math.round(received / 1024) + " KB";
            }
          },
        }
      );
      if (progress) {
        progress.value = 100;
        progress.hidden = true;
      }
      if (statusEl) {
        statusEl.textContent =
          "Loaded " + dayLabel + " (" + Math.round(text.length / 1024) + " KB csv)";
      }
      return text;
    } catch (error) {
      if (progress) progress.hidden = true;
      if (statusEl) {
        statusEl.textContent =
          "Day download failed" + (error && error.status ? " (" + error.status + ")" : "") + ".";
      }
      return null;
    }
  }

  function guestMaySmartMeter() {
    return (
      !global.WattcycleGuest ||
      !global.WattcycleGuest.allows ||
      global.WattcycleGuest.allows("smartmeter")
    );
  }

  async function applyMergedDay(parsed, date, dayLabel, statusEl) {
    global.WattcycleHistory.mergeSamples(parsed.pack);
    global.WattcycleSolarHistory.mergeSamples(parsed.solar);
    global.WattcycleEcoflowHistory.mergeSamples(parsed.eco);
    if (global.WattcycleSmartMeterHistory && parsed.smart && guestMaySmartMeter()) {
      global.WattcycleSmartMeterHistory.mergeSamples(parsed.smart);
    }
    activeDay = "";
    dayOverlayPack = null;
    dayOverlaySolar = null;
    dayOverlayEco = null;
    dayOverlaySmart = null;
    if (global.WattcycleHistoryPlugs) {
      await global.WattcycleHistoryPlugs.loadDay(date);
    }
    if (statusEl) {
      statusEl.textContent =
        "Merged " + dayLabel + " from SD (" + parsed.pack.length + " pack / " +
        parsed.solar.length + " solar pts) into live charts";
    }
  }

  async function applyOverlayDay(parsed, date, dayLabel, statusEl, selectDay) {
    activeDay = date;
    dayOverlayPack = parsed.pack;
    dayOverlaySolar = parsed.solar;
    dayOverlayEco = parsed.eco;
    dayOverlaySmart = guestMaySmartMeter() ? parsed.smart || [] : [];
    if (global.WattcycleHistoryPlugs) {
      await global.WattcycleHistoryPlugs.loadDay(date);
    }
    if (selectDay !== false) {
      const select = document.getElementById("historyDaySelect");
      if (select) select.value = date;
    }
    if (statusEl) {
      statusEl.textContent =
        "Showing SD day " + dayLabel + " (" + parsed.pack.length + " pack / " +
        parsed.solar.length + " solar pts)";
    }
  }

  async function loadDayIntoCharts(date, options) {
    const opts = options || {};
    if (!date || loadingDay) {
      return false;
    }
    loadingDay = true;
    let ok = false;
    try {
      const csv = await downloadDayCsv(date);
      if (!csv) {
        return false;
      }
      const parsed = parseCsvDay(csv);
      const statusEl = document.getElementById("historySdStatus");
      const dayLabel = global.WattcycleDateFormat.ymdToDmy(date);
      if (opts.mergeIntoLive) {
        await applyMergedDay(parsed, date, dayLabel, statusEl);
      } else {
        await applyOverlayDay(parsed, date, dayLabel, statusEl, opts.selectDay);
      }
      ok = true;
    } finally {
      loadingDay = false;
    }
    return ok;
  }

  function clearLiveMergeFlag() {
    todayMerged = false;
  }

  async function rematchTodayIntoLive() {
    clearLiveMergeFlag();
    const merged = await loadDayIntoCharts(utcDayString(Date.now()), {
      mergeIntoLive: true,
      selectDay: false,
    });
    if (merged) {
      todayMerged = true;
    }
    return merged;
  }

  function bindClearButtons() {
    const clearPack = document.getElementById("clearPackHistoryBtn");
    if (clearPack) {
      clearPack.addEventListener("click", function () {
        global.WattcycleHistory.clear();
        dayOverlayPack = null;
        activeDay = "";
        clearLiveMergeFlag();
      });
    }
    const clearSolar = document.getElementById("clearSolarHistoryBtn");
    if (clearSolar) {
      clearSolar.addEventListener("click", function () {
        global.WattcycleSolarHistory.clear();
        dayOverlaySolar = null;
        activeDay = "";
        clearLiveMergeFlag();
      });
    }
    const clearEcoflow = document.getElementById("clearEcoflowHistoryBtn");
    if (clearEcoflow) {
      clearEcoflow.addEventListener("click", function () {
        global.WattcycleEcoflowHistory.clear();
        clearLiveMergeFlag();
      });
    }
    const clearAc5000 = document.getElementById("clearAc5000HistoryBtn");
    if (clearAc5000) {
      clearAc5000.addEventListener("click", function () {
        if (global.WattcycleAc5000History) {
          global.WattcycleAc5000History.clear();
        }
        clearLiveMergeFlag();
      });
    }
    const clearSmart = document.getElementById("clearSmartMeterHistoryBtn");
    if (clearSmart) {
      clearSmart.addEventListener("click", function () {
        if (global.WattcycleSmartMeterHistory) {
          global.WattcycleSmartMeterHistory.clear();
        }
        dayOverlaySmart = null;
        activeDay = "";
        clearLiveMergeFlag();
      });
    }
  }

  function bindDayCatalogControls() {
    const yearEl = document.getElementById("historyYearSelect");
    const monthEl = document.getElementById("historyMonthSelect");
    if (yearEl) {
      yearEl.addEventListener("change", function () {
        monthFollowsYear = true;
        refreshSdDays();
      });
    }
    if (monthEl) {
      monthEl.addEventListener("change", function () {
        refreshSdDays();
      });
    }
    const select = document.getElementById("historyDaySelect");
    if (!select) {
      return;
    }
    select.addEventListener("change", function () {
      if (!select.value) {
        activeDay = "";
        dayOverlayPack = null;
        dayOverlaySolar = null;
        dayOverlayEco = null;
        dayOverlaySmart = null;
        const statusEl = document.getElementById("historySdStatus");
        if (statusEl) statusEl.textContent = "Live charts (localStorage + today SD merge)";
        rematchTodayIntoLive();
        return;
      }
      loadDayIntoCharts(select.value, { mergeIntoLive: false, selectDay: true });
    });
  }

  function bind() {
    if (bound) return;
    bound = true;
    document.querySelectorAll("[data-history-tab]").forEach(function (tab) {
      tab.addEventListener("click", function () {
        const name = tab.getAttribute("data-history-tab");
        activateHistoryTab(name);
        if (name === "plugs" && global.WattcycleHistoryPlugs) {
          global.WattcycleHistoryPlugs.render();
        }
      });
    });
    if (global.WattcycleHistoryPlugs) {
      global.WattcycleHistoryPlugs.bindFilter();
    }
    bindClearButtons();
    bindDayCatalogControls();
    refreshSdDays();
  }

  function renderHistory(data, packHistory, solarHistory, ecoflowHistory, smartHistory, ac5000History) {
    bind();
    if (data.valid && typeof data.totalAh === "number" && data.totalAh > 0) {
      lastTotalAh = data.totalAh;
    }
    const pack = activeDay && dayOverlayPack !== null ? dayOverlayPack : packHistory;
    const solar = activeDay && dayOverlaySolar !== null ? dayOverlaySolar : solarHistory;
    const ecoHist =
      activeDay && dayOverlayEco !== null
        ? dayOverlayEco
        : ecoflowHistory || global.WattcycleEcoflowHistory.all();
    const acHist = Array.isArray(ac5000History)
      ? ac5000History
      : global.WattcycleAc5000History
        ? global.WattcycleAc5000History.all()
        : [];
    const maySm =
      !global.WattcycleGuest ||
      !global.WattcycleGuest.allows ||
      global.WattcycleGuest.allows("smartmeter");
    const smHist = !maySm
      ? []
      : activeDay && dayOverlaySmart !== null
        ? dayOverlaySmart
        : Array.isArray(smartHistory)
          ? smartHistory
          : global.WattcycleSmartMeterHistory
            ? global.WattcycleSmartMeterHistory.all()
            : [];
    global.WattcycleHistoryCharts.paintPack(pack, lastTotalAh);
    global.WattcycleHistoryCharts.paintSolar(solar);
    global.WattcycleHistoryCharts.paintEco(ecoHist);
    if (global.WattcycleHistoryCharts.paintAc5000) {
      global.WattcycleHistoryCharts.paintAc5000(acHist);
    }
    if (global.WattcycleHistoryCharts.paintSmartMeter) {
      global.WattcycleHistoryCharts.paintSmartMeter(smHist);
    }
    if (global.WattcycleHistoryPlugs) {
      global.WattcycleHistoryPlugs.render();
    }
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.history = renderHistory;
})(window);
