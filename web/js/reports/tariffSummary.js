(function (global) {
  function bandLine(band) {
    const intervals = (band.intervals || [])
      .map(function (i) {
        return i.start + "→" + i.end;
      })
      .join(", ");
    return band.name + " · " + band.euroPerKwh + " €/kWh · " + (intervals || "—");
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
      rows.push({
        label: "Catalogue",
        value: "Sync " + cfg.catalogMeta.fetchedAt + " via " + (cfg.catalogMeta.providerId || "—"),
      });
    } else {
      rows.push({
        label: "Catalogue Tarif Bleu / Tempo",
        value: "Non synchronisé — fetch hub (P1). Les lignes « non chargé » ne s’affichent plus en faux négatif.",
      });
    }

    rows.push({
      label: "Abonnement €/mois",
      value: cfg.includeSubscriptionFee
        ? "Inclus au comparatif (ligne séparée) pour " + cfg.powerKva + " kVA"
        : "Exclu du comparatif",
    });
    return rows;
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
      td.textContent = row.value;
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
