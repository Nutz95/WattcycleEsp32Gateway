(function (global) {
  function enabledProfileIds(config) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    return global.WattcycleSubscriptionIds.PROFILE_IDS.filter(function (id) {
      return !!(cfg.enabled && cfg.enabled[id]);
    });
  }

  function countTempoIncompleteDays(subscription, days) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(subscription);
    const tz = cfg.timezone || "Europe/Paris";
    let incomplete = 0;
    (days || []).forEach(function (date) {
      if (!date) return;
      // Midday UTC ≈ afternoon Paris — enough to resolve the Tempo day key.
      const epoch = Date.parse(date + "T12:00:00Z");
      if (!Number.isFinite(epoch)) return;
      const priced = global.WattcycleTariffPriceAt.priceAt("trv_tempo", cfg, epoch);
      if (!priced || priced.incomplete) {
        incomplete += 1;
      }
    });
    return incomplete;
  }

  function costPlugsForProfile(subscription, profileId, plugDays) {
    const draft = Object.assign({}, global.WattcycleSubscriptionMigrate.migrate(subscription), {
      activeId: profileId,
    });
    const view = global.WattcycleTariffPricingResolve.costingConfig(draft);
    if (view.meta && view.meta.mode === "unavailable") {
      return {
        profileId: profileId,
        unavailable: true,
        reason: view.meta.reason || "unavailable",
        energyCost: NaN,
        buckets: global.WattcycleReportsCosting.emptyBuckets(),
      };
    }
    const buckets = global.WattcycleReportsCosting.emptyBuckets();
    (plugDays || []).forEach(function (day) {
      if (!day) return;
      global.WattcycleReportsCosting.mergeBuckets(
        buckets,
        global.WattcycleReportsCosting.costPlugDay(view, day)
      );
    });
    return {
      profileId: profileId,
      unavailable: false,
      reason: null,
      energyCost: buckets.totalCost,
      buckets: buckets,
    };
  }

  /// Compare enabled profiles on plugs energy for the selected Reports period.
  function compare(subscription, plugDays, periodId, dayCount) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(subscription);
    const ids = enabledProfileIds(cfg);
    const dateList = (plugDays || []).map(function (d) {
      return d && d.date;
    });
    const rows = ids.map(function (id) {
      const priced = costPlugsForProfile(cfg, id, plugDays);
      const labels = global.WattcycleSubscriptionIds.PROFILE_LABELS;
      if (priced.unavailable) {
        return {
          profileId: id,
          label: labels[id] || id,
          unavailable: true,
          reason: priced.reason,
          energyCost: NaN,
          feeCost: NaN,
          total: NaN,
          vsActive: null,
          incompleteDays: id === "trv_tempo" ? countTempoIncompleteDays(cfg, dateList) : 0,
          active: id === cfg.activeId,
        };
      }
      const monthly = global.WattcycleSubscriptionFeeProrata.profileFeePerMonth(cfg, id);
      const feeCost = cfg.includeSubscriptionFee
        ? global.WattcycleSubscriptionFeeProrata.feeForPeriod(monthly, periodId, dayCount)
        : 0;
      return {
        profileId: id,
        label: labels[id] || id,
        unavailable: false,
        reason: null,
        energyCost: priced.energyCost,
        feeCost: feeCost,
        total: priced.energyCost + feeCost,
        vsActive: null,
        incompleteDays: id === "trv_tempo" ? countTempoIncompleteDays(cfg, dateList) : 0,
        active: id === cfg.activeId,
      };
    });
    const activeRow = rows.find(function (row) {
      return row.active && !row.unavailable && Number.isFinite(row.total);
    });
    rows.forEach(function (row) {
      if (!activeRow || row.unavailable || !Number.isFinite(row.total)) {
        row.vsActive = null;
        return;
      }
      row.vsActive = row.total - activeRow.total;
    });
    return {
      currency: cfg.currency || "EUR",
      activeId: cfg.activeId,
      includeSubscriptionFee: !!cfg.includeSubscriptionFee,
      rows: rows,
    };
  }

  function renderTable(container, result) {
    container.innerHTML = "";
    if (!result || !result.rows) {
      return;
    }
    const caveat = document.createElement("p");
    caveat.className = "hint";
    caveat.textContent =
      "Comparatif indicatif sur l’énergie des prises (plugs) uniquement — pas une facture EDF. " +
      (result.includeSubscriptionFee
        ? "Abonnement €/mois proratisé sur la période."
        : "Abonnement €/mois exclu (case Tariffs).");
    container.appendChild(caveat);

    const table = document.createElement("table");
    table.className = "data-table";
    table.innerHTML =
      "<thead><tr>" +
      "<th>Abonnement</th><th>Énergie (plugs)</th><th>Abonnement</th><th>Total</th><th>vs actif</th>" +
      "</tr></thead>";
    const tbody = document.createElement("tbody");
    result.rows.forEach(function (row) {
      const tr = document.createElement("tr");
      if (row.active) {
        tr.className = "is-active-profile";
      }
      if (row.unavailable) {
        tr.innerHTML =
          "<td>" +
          row.label +
          (row.active ? " ★" : "") +
          "</td><td colspan=\"4\">" +
          (row.reason || "indisponible") +
          "</td>";
      } else {
        const warn =
          row.incompleteDays > 0
            ? " <span class=\"hint\">(" + row.incompleteDays + " j. Tempo incomplets)</span>"
            : "";
        tr.innerHTML =
          "<td>" +
          row.label +
          (row.active ? " ★" : "") +
          warn +
          "</td><td>" +
          row.energyCost.toFixed(2) +
          " " +
          result.currency +
          "</td><td>" +
          row.feeCost.toFixed(2) +
          " " +
          result.currency +
          "</td><td>" +
          row.total.toFixed(2) +
          " " +
          result.currency +
          "</td><td>" +
          (row.vsActive == null
            ? "—"
            : (row.vsActive >= 0 ? "+" : "") + row.vsActive.toFixed(2) + " " + result.currency) +
          "</td>";
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);
  }

  global.WattcycleSubscriptionCompare = {
    enabledProfileIds: enabledProfileIds,
    compare: compare,
    renderTable: renderTable,
    countTempoIncompleteDays: countTempoIncompleteDays,
  };
})(window);
