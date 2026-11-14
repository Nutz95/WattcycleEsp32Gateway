(function (global) {
  function cal() {
    return global.WattcycleTariffTempoCalendar;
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
      const priorIso = cal().shiftYear(cal().isoFromYmd(y, m, d), -1);
      if (priorIso && byDate[priorIso]) known += 1;
    }
    return { known: known, daysInMonth: daysInMonth };
  }

  function appendPriorStrip(row, y, m, byDate, daysInMonth) {
    const priorDots = document.createElement("div");
    priorDots.className = "tempo-cal-dots is-prior";
    priorDots.title = "Même mois N-1 (uniquement les jours connus)";
    for (let d = 1; d <= daysInMonth; d += 1) {
      const priorIso = cal().shiftYear(cal().isoFromYmd(y, m, d), -1);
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
      const iso = cal().isoFromYmd(y, m, d);
      const color = byDate[iso] || null;
      const pred = !color && predicted[iso] ? predicted[iso] : null;
      const priorIso = cal().shiftYear(iso, -1);
      const prior = priorIso ? byDate[priorIso] : null;
      let title = iso + " · " + global.WattcycleTariffTempoChip.labelFr(color || pred || "unknown");
      if (pred) title += " (prévu)";
      if (prior) title += " · N-1 " + global.WattcycleTariffTempoChip.labelFr(prior);
      dots.appendChild(makeDot(color || pred || "unknown", !!pred, title));
    }
    row.appendChild(dots);
    if (priorCoverage(y, m, byDate).known >= 3) {
      appendPriorStrip(row, y, m, byDate, daysInMonth);
    }
    host.appendChild(row);
  }

  function appendSeasonSummary(container, byDate) {
    const win = cal().seasonWindow(new Date());
    const priorFrom = cal().shiftYear(win.from, -1);
    const priorTo = cal().shiftYear(win.to, -1);
    const curCounts = cal().countColors(byDate, win.from, win.to);
    const priorCounts = cal().countColors(byDate, priorFrom, priorTo);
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
  }

  function appendLegend(container) {
    const legend = document.createElement("div");
    legend.className = "tempo-cal-legend";
    ["blue", "white", "red", "unknown"].forEach(function (c) {
      legend.appendChild(makeDot(c, false, c));
      legend.appendChild(
        document.createTextNode(" " + global.WattcycleTariffTempoChip.labelFr(c) + " ")
      );
    });
    legend.appendChild(makeDot("blue", true, "prévu"));
    legend.appendChild(document.createTextNode(" prévu"));
    container.appendChild(legend);
  }

  function appendMonthRows(container, startY, startM, endY, endM, byDate, predicted) {
    let y = startY;
    let m = startM;
    let steps = 0;
    while (steps < 24 && (y < endY || (y === endY && m <= endM))) {
      renderMonthRow(container, y, m, byDate, predicted);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      steps += 1;
    }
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
    appendSeasonSummary(container, byDate);
    appendLegend(container);
    appendMonthRows(
      container,
      Number(first.slice(0, 4)),
      Number(first.slice(5, 7)),
      Number(last.slice(0, 4)),
      Number(last.slice(5, 7)),
      byDate,
      predicted
    );
  }

  global.WattcycleTariffTempoCalendarRender = { render: render };
})(window);
