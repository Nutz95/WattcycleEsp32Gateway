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

  function makeDot(color, predicted, title) {
    const el = document.createElement("span");
    el.className =
      "tempo-cal-dot " +
      global.WattcycleTariffTempoChip.colorClass(color || "unknown") +
      (predicted ? " is-predicted" : "");
    el.title = title || "";
    el.setAttribute("aria-label", title || color || "inconnu");
    return el;
  }

  function monthLabel(y, m) {
    return String(m).padStart(2, "0") + "/" + y;
  }

  function priorCoverage(y, m, byDate) {
    const daysInMonth = new Date(y, m, 0).getDate();
    let known = 0;
    for (let d = 1; d <= daysInMonth; d += 1) {
      const priorIso = shiftYear(isoFromYmd(y, m, d), -1);
      if (priorIso && byDate[priorIso]) {
        known += 1;
      }
    }
    return { known: known, daysInMonth: daysInMonth };
  }

  function renderMonthRow(host, y, m, byDate, predicted) {
    const row = document.createElement("div");
    row.className = "tempo-cal-month";
    const label = document.createElement("div");
    label.className = "tempo-cal-month-label";
    label.textContent = monthLabel(y, m);
    row.appendChild(label);
    const dots = document.createElement("div");
    dots.className = "tempo-cal-dots";
    const daysInMonth = new Date(y, m, 0).getDate();
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = isoFromYmd(y, m, d);
      const color = byDate[iso] || null;
      const pred = !color && predicted[iso] ? predicted[iso] : null;
      const priorIso = shiftYear(iso, -1);
      const prior = priorIso ? byDate[priorIso] : null;
      let title = iso + " · " + global.WattcycleTariffTempoChip.labelFr(color || pred || "unknown");
      if (pred) {
        title += " (prévu)";
      }
      if (prior) {
        title += " · N-1 " + global.WattcycleTariffTempoChip.labelFr(prior);
      }
      dots.appendChild(makeDot(color || pred || "unknown", !!pred, title));
    }
    row.appendChild(dots);
    // Only paint the N-1 strip when we actually have prior-year days (avoid a fake
    // full row of "inconnu" when history only covers ~400 days).
    const coverage = priorCoverage(y, m, byDate);
    if (coverage.known >= 3) {
      const priorDots = document.createElement("div");
      priorDots.className = "tempo-cal-dots is-prior";
      priorDots.title = "Même mois N-1 (uniquement les jours connus)";
      for (let d = 1; d <= daysInMonth; d += 1) {
        const priorIso = shiftYear(isoFromYmd(y, m, d), -1);
        const prior = priorIso ? byDate[priorIso] : null;
        if (!prior) {
          const gap = document.createElement("span");
          gap.className = "tempo-cal-dot is-gap";
          gap.title = (priorIso || "") + " · N-1 absent";
          priorDots.appendChild(gap);
        } else {
          priorDots.appendChild(makeDot(prior, false, priorIso + " · N-1"));
        }
      }
      row.appendChild(priorDots);
    }
    host.appendChild(row);
  }

  function seasonWindow(now) {
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    // Tempo season: 1 Sep → 31 Aug.
    if (m >= 9) {
      return { from: isoFromYmd(y, 9, 1), to: isoFromYmd(y + 1, 8, 31) };
    }
    return { from: isoFromYmd(y - 1, 9, 1), to: isoFromYmd(y, 8, 31) };
  }

  function render(container, config) {
    container.innerHTML = "";
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const byDate = (cfg.tempoCalendar && cfg.tempoCalendar.byDate) || {};
    const predicted = (cfg.tempoCalendar && cfg.tempoCalendar.predicted) || {};
    const keys = Object.keys(byDate).concat(Object.keys(predicted)).sort();
    if (keys.length === 0) {
      container.appendChild(
        document.createTextNode("Pas encore de calendrier — Sync hub / Refresh puis réessayez.")
      );
      return;
    }
    const first = keys[0];
    const last = keys[keys.length - 1];
    const startY = Number(first.slice(0, 4));
    const startM = Number(first.slice(5, 7));
    const endY = Number(last.slice(0, 4));
    const endM = Number(last.slice(5, 7));

    const win = seasonWindow(new Date());
    const priorFrom = shiftYear(win.from, -1);
    const priorTo = shiftYear(win.to, -1);
    const curCounts = countColors(byDate, win.from, win.to);
    const priorCounts = countColors(byDate, priorFrom, priorTo);
    const summary = document.createElement("p");
    summary.className = "hint";
    summary.textContent =
      "Saison " +
      win.from.slice(0, 4) +
      "/" +
      win.to.slice(0, 4) +
      " · B " +
      curCounts.blue +
      " / W " +
      curCounts.white +
      " / R " +
      curCounts.red +
      " · N-1 B " +
      priorCounts.blue +
      " / W " +
      priorCounts.white +
      " / R " +
      priorCounts.red +
      " · rangée N-1 seulement si l’historique hub la couvre (~400 j.)";
    container.appendChild(summary);

    const legend = document.createElement("div");
    legend.className = "tempo-cal-legend";
    ["blue", "white", "red", "unknown"].forEach(function (c) {
      legend.appendChild(makeDot(c, false, c));
      legend.appendChild(document.createTextNode(" " + global.WattcycleTariffTempoChip.labelFr(c) + " "));
    });
    legend.appendChild(makeDot("blue", true, "prévu"));
    legend.appendChild(document.createTextNode(" prévu"));
    container.appendChild(legend);

    let y = startY;
    let m = startM;
    const guard = 24;
    let steps = 0;
    while (steps < guard && (y < endY || (y === endY && m <= endM))) {
      renderMonthRow(container, y, m, byDate, predicted);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      steps += 1;
    }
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
      if (!host.hidden && host.childNodes.length) {
        host.hidden = true;
        return;
      }
      status.textContent = "Chargement calendrier…";
      host.hidden = false;
      global.WattcycleTariffTempoCalendar.pullCalendar(api.draft)
        .then(function (next) {
          Object.keys(next).forEach(function (key) {
            api.draft[key] = next[key];
          });
          status.textContent =
            "Jours: " +
            Object.keys((next.tempoCalendar && next.tempoCalendar.byDate) || {}).length +
            " officiels · " +
            Object.keys((next.tempoCalendar && next.tempoCalendar.predicted) || {}).length +
            " prévus";
          render(host, next);
          api.emit();
          api.refreshSummary();
        })
        .catch(function (err) {
          status.textContent =
            "Échec calendrier: " + (err && err.message ? err.message : String(err));
          host.hidden = true;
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
    render: render,
    attachButton: attachButton,
    countColors: countColors,
    shiftYear: shiftYear,
  };
})(window);
