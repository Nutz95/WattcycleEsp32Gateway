(function (global) {
  function bandLine(band) {
    const intervals = (band.intervals || [])
      .map(function (i) {
        return i.start + "→" + i.end;
      })
      .join(", ");
    return band.name + " · " + band.euroPerKwh + " €/kWh · " + (intervals || "—");
  }

  /// Reject null/undefined — Number(null) is 0 and would look like a real rate.
  function finiteRate(value) {
    return value != null && value !== "" && Number.isFinite(Number(value));
  }

  function buildSummary(config) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const labels = global.WattcycleSubscriptionIds.PROFILE_LABELS;
    const preset = global.WattcycleHcPresets.findPreset(cfg.hcPresetId);
    const pricing = global.WattcycleTariffPricingResolve.resolvePricing(cfg);
    const rows = [];

    rows.push({
      label: "Abonnement actif",
      value: (labels[cfg.activeId] || cfg.activeId) + " · " + cfg.powerKva + " kVA · " + cfg.timezone,
    });
    rows.push({
      label: "Preset plages",
      value: preset.label + " (horaires du profil manuel uniquement ; les €/kWh manuels restent ceux édités).",
    });
    rows.push({
      label: "Costing Reports",
      value:
        pricing.mode === "manual"
          ? "Profil manuel (prix + plages ci-dessous)."
          : pricing.reason || pricing.mode,
    });

    const win = cfg.profiles.manual_hphc && cfg.profiles.manual_hphc.windows && cfg.profiles.manual_hphc.windows[0];
    if (win) {
      (win.bands || []).forEach(function (band) {
        rows.push({ label: "Manuel · " + band.name, value: bandLine(band) });
      });
    }

    if (cfg.catalogMeta && cfg.catalogMeta.fetchedAt) {
      let catalogLine =
        "Sync " +
        cfg.catalogMeta.fetchedAt +
        " via " +
        (cfg.catalogMeta.providerId || "—");
      if (cfg.catalogMeta.effectiveFrom) {
        catalogLine += " · effet " + cfg.catalogMeta.effectiveFrom;
      }
      if (cfg.catalogMeta.powerKva) {
        catalogLine += " · " + cfg.catalogMeta.powerKva + " kVA";
      }
      if (
        cfg.catalogMeta.powerKva &&
        Number(cfg.catalogMeta.powerKva) !== Number(cfg.powerKva)
      ) {
        catalogLine +=
          " · DÉCALÉ (souscrit " + cfg.powerKva + " kVA — changer la puissance ou Sync)";
      }
      if (cfg.catalogMeta.stale) {
        catalogLine +=
          " · PÉRIMÉ (min " + (cfg.catalogMeta.minEffectiveFrom || "?") + ")";
      }
      rows.push({
        label: "Catalogue",
        value: catalogLine,
      });
    } else {
      rows.push({
        label: "Catalogue Tarif Bleu / Tempo",
        value: "Non synchronisé — ouvrir Providers → Sync hub.",
      });
    }

    const base = cfg.profiles.trv_base || {};
    rows.push({
      label: "Tarif Bleu Base",
      value: finiteRate(base.rate)
        ? base.rate + " €/kWh · abo " + (finiteRate(base.feePerMonth) ? base.feePerMonth : "—") + " €/mois"
        : "non chargé · abo —",
    });
    const hphc = cfg.profiles.trv_hphc || {};
    rows.push({
      label: "Tarif Bleu HC/HP",
      value:
        (finiteRate(hphc.hp) ? "HP " + hphc.hp : "HP non chargé") +
        " · " +
        (finiteRate(hphc.hc) ? "HC " + hphc.hc : "HC non chargé") +
        (finiteRate(hphc.feePerMonth) ? " · abo " + hphc.feePerMonth + " €/mois" : ""),
    });
    const tempo = cfg.profiles.trv_tempo || {};
    const rc = tempo.ratesByColor;
    if (rc && rc.blue && rc.white && rc.red) {
      rows.push({
        label: "Tempo (catalogue)",
        value:
          "Bleu " +
          rc.blue.hp +
          "/" +
          rc.blue.hc +
          " · Blanc " +
          rc.white.hp +
          "/" +
          rc.white.hc +
          " · Rouge " +
          rc.red.hp +
          "/" +
          rc.red.hc +
          (finiteRate(tempo.feePerMonth) ? " · abo " + tempo.feePerMonth + " €/mois" : ""),
      });
    } else {
      rows.push({
        label: "Tempo (catalogue)",
        value: "non chargé",
      });
    }
    const cal = cfg.tempoCalendar || {};
    rows.push({
      label: "Tempo couleurs",
      kind: "tempo-days",
      today: cal.today || "unknown",
      tomorrow: cal.tomorrow || "unknown",
      source: cal.source || null,
    });

    rows.push({
      label: "Abonnement €/mois",
      value: cfg.includeSubscriptionFee
        ? "Inclus au comparatif (ligne séparée) pour " + cfg.powerKva + " kVA"
        : "Exclu du comparatif",
    });
    return rows;
  }

  function renderValueCell(td, row) {
    if (row.kind === "tempo-days") {
      const wrap = document.createElement("div");
      wrap.className = "tempo-day-chip-row";
      wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J ·", row.today));
      wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J+1 ·", row.tomorrow));
      if (row.source) {
        const src = document.createElement("span");
        src.className = "hint";
        src.textContent = " · " + row.source;
        wrap.appendChild(src);
      }
      td.appendChild(wrap);
      return;
    }
    td.textContent = row.value;
  }

  function renderSummaryTable(container, config) {
    container.innerHTML = "";
    const table = document.createElement("table");
    table.className = "data-table tariff-summary-table";
    const thead = document.createElement("thead");
    thead.innerHTML = "<tr><th>Élément</th><th>Valeur</th></tr>";
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    buildSummary(config).forEach(function (row) {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = row.label;
      const td = document.createElement("td");
      renderValueCell(td, row);
      tr.appendChild(th);
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);
  }

  global.WattcycleTariffSummary = {
    buildSummary: buildSummary,
    renderSummaryTable: renderSummaryTable,
  };
})(window);
