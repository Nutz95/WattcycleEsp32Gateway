(function (global) {
  function bandLine(band) {
    const intervals = (band.intervals || [])
      .map(function (i) {
        return i.start + "→" + i.end;
      })
      .join(", ");
    return band.name + " · " + band.euroPerKwh + " €/kWh · " + (intervals || "—");
  }

  function finiteRate(value) {
    return value != null && value !== "" && Number.isFinite(Number(value));
  }

  function pushActiveAndCosting(cfg, rows) {
    const labels = global.WattcycleSubscriptionIds.PROFILE_LABELS;
    const preset = global.WattcycleHcPresets.findPreset(cfg.hcPresetId);
    const pricing = global.WattcycleTariffPricingResolve.resolvePricing(cfg);
    rows.push({
      label: "Abonnement actif",
      value: (labels[cfg.activeId] || cfg.activeId) + " · " + cfg.powerKva + " kVA · " + cfg.timezone,
    });
    rows.push({
      label: "Preset plages",
      value:
        preset.label +
        " (horaires du profil manuel uniquement ; les €/kWh manuels restent ceux édités).",
    });
    rows.push({
      label: "Costing Reports",
      value:
        pricing.mode === "manual"
          ? "Profil manuel (prix + plages ci-dessous)."
          : pricing.reason || pricing.mode,
    });
  }

  function pushManualBands(cfg, rows) {
    const win =
      cfg.profiles.manual_hphc &&
      cfg.profiles.manual_hphc.windows &&
      cfg.profiles.manual_hphc.windows[0];
    if (!win) return;
    (win.bands || []).forEach(function (band) {
      rows.push({ label: "Manuel · " + band.name, value: bandLine(band) });
    });
  }

  function pushCatalogMeta(cfg, rows) {
    if (!(cfg.catalogMeta && cfg.catalogMeta.fetchedAt)) {
      rows.push({
        label: "Catalogue Tarif Bleu / Tempo",
        value: "Non synchronisé — ouvrir Providers → Sync hub.",
      });
      return;
    }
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
      catalogLine += " · PÉRIMÉ (min " + (cfg.catalogMeta.minEffectiveFrom || "?") + ")";
    }
    rows.push({ label: "Catalogue", value: catalogLine });
  }

  function pushTrvProfiles(cfg, rows) {
    const base = cfg.profiles.trv_base || {};
    rows.push({
      label: "Tarif Bleu Base",
      value: finiteRate(base.rate)
        ? base.rate +
          " €/kWh · abo " +
          (finiteRate(base.feePerMonth) ? base.feePerMonth : "—") +
          " €/mois"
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
      return;
    }
    rows.push({ label: "Tempo (catalogue)", value: "non chargé" });
  }

  function tempoSourceLabel(cfg, sourceId) {
    const id = String(sourceId || "");
    if (!id) {
      return "Calendrier Tempo";
    }
    const providers = (cfg && cfg.providers) || [];
    for (let i = 0; i < providers.length; i += 1) {
      if (providers[i] && providers[i].id === id) {
        return providers[i].label || id;
      }
    }
    if (id === "calendrier_tempo") {
      return "Calendrier Tempo";
    }
    if (id === "api_couleur_tempo") {
      return "API Couleur Tempo";
    }
    return id;
  }

  function pushTempoDaysAndFee(cfg, rows) {
    const cal = cfg.tempoCalendar || {};
    rows.push({
      label: "Tempo couleurs",
      kind: "tempo-days",
      today: cal.today || "unknown",
      tomorrow: cal.tomorrow || "unknown",
      source: cal.source || null,
      sourceLabel: tempoSourceLabel(cfg, cal.source),
    });
    rows.push({
      label: "Abonnement €/mois",
      value: cfg.includeSubscriptionFee
        ? "Inclus au comparatif (ligne séparée) pour " + cfg.powerKva + " kVA"
        : "Exclu du comparatif",
    });
  }

  function buildSummary(config) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const rows = [];
    pushActiveAndCosting(cfg, rows);
    pushManualBands(cfg, rows);
    pushCatalogMeta(cfg, rows);
    pushTrvProfiles(cfg, rows);
    pushTempoDaysAndFee(cfg, rows);
    return rows;
  }

  global.WattcycleTariffSummaryRows = { buildSummary: buildSummary };
})(window);
