(function (global) {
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

  function reveal(host, status, api) {
    if (!host || !api || !api.draft) {
      return Promise.reject(new Error("calendar host missing"));
    }
    if (!host.hidden && host.childNodes.length) {
      host.hidden = true;
      if (status) status.textContent = "";
      return Promise.resolve(api.draft);
    }
    if (status) status.textContent = "Chargement calendrier…";
    host.hidden = false;
    return pullCalendar(api.draft)
      .then(function (next) {
        Object.keys(next).forEach(function (key) {
          api.draft[key] = next[key];
        });
        if (status) {
          status.textContent =
            "Jours: " +
            Object.keys((next.tempoCalendar && next.tempoCalendar.byDate) || {}).length +
            " officiels · " +
            Object.keys((next.tempoCalendar && next.tempoCalendar.predicted) || {}).length +
            " prévus";
        }
        global.WattcycleTariffTempoCalendarRender.render(host, next);
        if (api.emit) api.emit();
        if (api.refreshSummary) api.refreshSummary();
        return next;
      })
      .catch(function (err) {
        if (status) {
          status.textContent =
            "Échec calendrier: " + (err && err.message ? err.message : String(err));
        }
        host.hidden = true;
        throw err;
      });
  }

  function attachButton(parent, api) {
    const wrap = document.createElement("div");
    wrap.className = "tempo-cal-panel";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Calendrier Tempo";
    const host = document.createElement("div");
    host.className = "tempo-cal-host";
    host.hidden = true;
    const status = document.createElement("p");
    status.className = "hint";
    btn.addEventListener("click", function () {
      reveal(host, status, api).catch(function () {
        // Status line already carries the error.
      });
    });
    wrap.appendChild(btn);
    wrap.appendChild(status);
    wrap.appendChild(host);
    parent.appendChild(wrap);
  }

  global.WattcycleTariffTempoCalendar = {
    mergeHubCalendar: mergeHubCalendar,
    pullCalendar: pullCalendar,
    reveal: reveal,
    attachButton: attachButton,
    countColors: countColors,
    shiftYear: shiftYear,
    seasonWindow: seasonWindow,
    isoFromYmd: isoFromYmd,
  };
})(window);
