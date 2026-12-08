(function (global) {
  function finiteRate(value) {
    return value != null && value !== "" && Number.isFinite(Number(value));
  }

  function manualWindows(cfg) {
    return JSON.parse(
      JSON.stringify((cfg.profiles.manual_hphc && cfg.profiles.manual_hphc.windows) || [])
    );
  }

  function baseWindows(cfg) {
    const rate = cfg.profiles.trv_base && cfg.profiles.trv_base.rate;
    if (!finiteRate(rate)) return null;
    return [
      {
        id: "trv_base",
        from: "01-01",
        to: "12-31",
        bands: [
          {
            name: "Base",
            euroPerKwh: Number(rate),
            intervals: [{ start: "00:00", end: "00:00" }],
          },
        ],
      },
    ];
  }

  function hphcWindows(cfg) {
    const prof = cfg.profiles.trv_hphc || {};
    if (!finiteRate(prof.hp) || !finiteRate(prof.hc)) return null;
    const preset = global.WattcycleHcPresets.findPreset(cfg.hcPresetId);
    const hcIntervals = global.WattcycleHcPresets.hcIntervalsOf(preset);
    return [
      {
        id: "trv_hphc",
        from: "01-01",
        to: "12-31",
        bands: [
          {
            name: "HC",
            euroPerKwh: Number(prof.hc),
            intervals: hcIntervals,
          },
          {
            name: "HP",
            euroPerKwh: Number(prof.hp),
            intervals: [{ start: "00:00", end: "00:00" }],
          },
        ],
      },
    ];
  }

  function catalogGate(cfg, windows, currency) {
    const R = global.WattcycleTariffPricingResult;
    const labels = global.WattcycleSubscriptionIds.PROFILE_LABELS;
    if (!(cfg.catalogMeta && cfg.catalogMeta.fetchedAt)) {
      return R.unavailable(
        currency,
        windows,
        "Abonnement actif = " +
          (labels[cfg.activeId] || cfg.activeId) +
          ". Catalogue non synchronisé. Utilisez « Sync hub » dans Tariffs, ou basculez sur Manuel HC/HP.",
        cfg.activeId
      );
    }
    if (cfg.catalogMeta.stale) {
      return R.unavailable(
        currency,
        windows,
        "Catalogue hub périmé (effet " +
          (cfg.catalogMeta.effectiveFrom || "?") +
          ", minimum " +
          (cfg.catalogMeta.minEffectiveFrom || "?") +
          "). Refresh hub puis Sync, ou basculez sur Manuel HC/HP.",
        cfg.activeId
      );
    }
    if (
      cfg.catalogMeta.powerKva &&
      Number(cfg.catalogMeta.powerKva) !== Number(cfg.powerKva)
    ) {
      return R.unavailable(
        currency,
        windows,
        "Catalogue calé sur " +
          cfg.catalogMeta.powerKva +
          " kVA alors que l’abonnement souscrit est " +
          cfg.powerKva +
          " kVA. Resélectionnez la puissance ou Sync hub.",
        cfg.activeId
      );
    }
    return null;
  }

  function resolveCatalogProfile(cfg, windows, currency) {
    const R = global.WattcycleTariffPricingResult;
    if (cfg.activeId === "trv_base") {
      const built = baseWindows(cfg);
      if (!built) {
        return R.unavailable(
          currency,
          windows,
          "Tarif Bleu Base non chargé dans le catalogue hub.",
          cfg.activeId
        );
      }
      return R.catalog(currency, built, "trv_base");
    }
    if (cfg.activeId === "trv_hphc") {
      const built = hphcWindows(cfg);
      if (!built) {
        return R.unavailable(
          currency,
          windows,
          "Tarif Bleu HC/HP non chargé dans le catalogue hub.",
          cfg.activeId
        );
      }
      return R.catalog(currency, built, "trv_hphc");
    }
    if (cfg.activeId === "trv_tempo") {
      const rates = cfg.profiles.trv_tempo && cfg.profiles.trv_tempo.ratesByColor;
      if (!rates) {
        return R.unavailable(
          currency,
          windows,
          "Grille Tempo non chargée dans le catalogue hub.",
          cfg.activeId
        );
      }
      return R.tempo(
        currency,
        windows,
        rates,
        (cfg.tempoCalendar && cfg.tempoCalendar.byDate) || {},
        cfg.timezone || "Europe/Paris"
      );
    }
    return R.unavailable(currency, windows, "Profil actif inconnu.", cfg.activeId);
  }

  function resolvePricing(config) {
    const R = global.WattcycleTariffPricingResult;
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const windows = manualWindows(cfg);
    const currency = cfg.currency || "EUR";
    if (cfg.activeId === "manual_hphc") {
      return R.manual(currency, windows);
    }
    const blocked = catalogGate(cfg, windows, currency);
    if (blocked) return blocked;
    return resolveCatalogProfile(cfg, windows, currency);
  }

  function costingConfig(config) {
    const migrated = global.WattcycleSubscriptionMigrate.migrate(config);
    const resolved = resolvePricing(migrated);
    const out = {
      currency: resolved.currency,
      windows: resolved.windows,
      timezone: migrated.timezone || "Europe/Paris",
      meta: resolved,
    };
    if (resolved.mode === "tempo") {
      out.subscription = migrated;
    }
    return out;
  }

  global.WattcycleTariffPricingResolve = {
    resolvePricing: resolvePricing,
    costingConfig: costingConfig,
  };
})(window);
