(function (global) {
  const CALENDAR_LABEL = "Calendrier Tempo";

  function isoFromYmd(y, m, d) {
    const mm = m < 10 ? "0" + m : String(m);
    const dd = d < 10 ? "0" + d : String(d);
    return y + "-" + mm + "-" + dd;
  }

  function shiftYear(iso, deltaYears) {
    if (!iso || iso.length < 10) {
      return null;
    }
    const y = Number(iso.slice(0, 4)) + deltaYears;
    if (!Number.isFinite(y)) {
      return null;
    }
    return y + iso.slice(4);
  }

  function countColors(byDate, fromIso, toIso) {
    const out = { blue: 0, white: 0, red: 0, unknown: 0, total: 0 };
    Object.keys(byDate || {}).forEach(function (key) {
      if (fromIso && key < fromIso) return;
      if (toIso && key > toIso) return;
      const row = byDate[key];
      const color = typeof row === "string" ? row : row && row.c;
      out.total += 1;
      if (color === "blue") out.blue += 1;
      else if (color === "white") out.white += 1;
      else if (color === "red") out.red += 1;
      else out.unknown += 1;
    });
    return out;
  }

  function mergeHubCalendar(config, payload) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    if (!payload || typeof payload !== "object" || !payload.byDate) {
      return cfg;
    }
    const byDate = Object.assign({}, (cfg.tempoCalendar && cfg.tempoCalendar.byDate) || {});
    const predicted = Object.assign({}, (cfg.tempoCalendar && cfg.tempoCalendar.predicted) || {});
    Object.keys(payload.byDate).forEach(function (key) {
      const row = payload.byDate[key];
      const color = row && row.c;
      if (!color || color === "unknown") {
        return;
      }
      if (row.p) {
        predicted[key] = color;
        return;
      }
      byDate[key] = color;
      delete predicted[key];
    });
    cfg.tempoCalendar = Object.assign({}, cfg.tempoCalendar || {}, {
      byDate: byDate,
      predicted: predicted,
      calendarFetchedAt: payload.fetchedAt
        ? new Date(Number(payload.fetchedAt) * 1000).toISOString()
        : new Date().toISOString(),
      calendarSource: payload.source || null,
    });
    return cfg;
  }

  async function pullCalendar(config) {
    const res = await fetch("/api/tempo-calendar", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error("tempo-calendar HTTP " + res.status);
    }
    const payload = await res.json();
    return mergeHubCalendar(config, payload);
  }

  function seasonWindow(now) {
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    if (m >= 9) {
      return { from: isoFromYmd(y, 9, 1), to: isoFromYmd(y + 1, 8, 31) };
    }
    return { from: isoFromYmd(y - 1, 9, 1), to: isoFromYmd(y, 8, 31) };
  }

  function formatCalendarStatus(next) {
    const byDate = (next.tempoCalendar && next.tempoCalendar.byDate) || {};
    const predicted = (next.tempoCalendar && next.tempoCalendar.predicted) || {};
    return (
      "Jours: " +
      Object.keys(byDate).length +
      " officiels · " +
      Object.keys(predicted).length +
      " prévus"
    );
  }

  function applyDraft(api, next) {
    Object.keys(next).forEach(function (key) {
      api.draft[key] = next[key];
    });
    api.emit();
    api.refreshSummary();
  }

  function hidePanel(panel) {
    panel.host.hidden = true;
    panel.host.replaceChildren();
    panel.status.textContent = "";
  }

  function togglePanel(panel, api) {
    if (!api || !api.draft) {
      panel.status.textContent = "Échec calendrier: draft manquant";
      return Promise.resolve();
    }
    if (!panel.host.hidden && panel.host.childNodes.length) {
      hidePanel(panel);
      return Promise.resolve();
    }
    panel.status.textContent = "Chargement calendrier…";
    panel.host.hidden = false;
    panel.root.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return pullCalendar(api.draft)
      .then(function (next) {
        applyDraft(api, next);
        panel.status.textContent = formatCalendarStatus(next);
        global.WattcycleTariffTempoCalendarRender.render(panel.host, next);
      })
      .catch(function (err) {
        panel.status.textContent =
          "Échec calendrier: " + (err && err.message ? err.message : String(err));
        panel.host.hidden = true;
        panel.host.replaceChildren();
      });
  }

  function createPanel() {
    const root = document.createElement("div");
    root.className = "tempo-cal-panel";
    const status = document.createElement("p");
    status.className = "hint";
    const host = document.createElement("div");
    host.className = "tempo-cal-host";
    host.hidden = true;
    root.appendChild(status);
    root.appendChild(host);
    const panel = { root: root, host: host, status: status };
    panel.hide = function () {
      hidePanel(panel);
    };
    panel.toggle = function (api) {
      return togglePanel(panel, api);
    };
    return panel;
  }

  global.WattcycleTariffTempoCalendar = {
    CALENDAR_LABEL: CALENDAR_LABEL,
    mergeHubCalendar: mergeHubCalendar,
    pullCalendar: pullCalendar,
    createPanel: createPanel,
    countColors: countColors,
    shiftYear: shiftYear,
    seasonWindow: seasonWindow,
    isoFromYmd: isoFromYmd,
  };
})(window);
