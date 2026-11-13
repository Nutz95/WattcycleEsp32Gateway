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
    const hcIntervals = (preset && preset.intervals) || [{ start: "22:00", end: "06:00" }];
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

  /// Resolve what Reports may cost today.
  function resolvePricing(config) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const windows = manualWindows(cfg);
    if (cfg.activeId === "manual_hphc") {
      return {
        mode: "manual",
        currency: cfg.currency || "EUR",
        windows: windows,
        reason: null,
        profileId: "manual_hphc",
      };
    }
    if (!(cfg.catalogMeta && cfg.catalogMeta.fetchedAt)) {
      return {
        mode: "unavailable",
        currency: cfg.currency || "EUR",
        windows: windows,
        reason:
          "Abonnement actif = " +
          (global.WattcycleSubscriptionIds.PROFILE_LABELS[cfg.activeId] || cfg.activeId) +
          ". Catalogue non synchronisé. Utilisez « Sync hub » dans Tariffs, ou basculez sur Manuel HC/HP.",
        profileId: cfg.activeId,
      };
    }
    if (cfg.catalogMeta.stale) {
      return {
        mode: "unavailable",
        currency: cfg.currency || "EUR",
        windows: windows,
        reason:
          "Catalogue hub périmé (effet " +
          (cfg.catalogMeta.effectiveFrom || "?") +
          ", minimum " +
          (cfg.catalogMeta.minEffectiveFrom || "?") +
          "). Refresh hub puis Sync, ou basculez sur Manuel HC/HP.",
        profileId: cfg.activeId,
      };
    }
    if (
      cfg.catalogMeta.powerKva &&
      Number(cfg.catalogMeta.powerKva) !== Number(cfg.powerKva)
    ) {
      return {
        mode: "unavailable",
        currency: cfg.currency || "EUR",
        windows: windows,
        reason:
          "Catalogue calé sur " +
          cfg.catalogMeta.powerKva +
          " kVA alors que l’abonnement souscrit est " +
          cfg.powerKva +
          " kVA. Resélectionnez la puissance ou Sync hub.",
        profileId: cfg.activeId,
      };
    }
    if (cfg.activeId === "trv_base") {
      const built = baseWindows(cfg);
      if (!built) {
        return {
          mode: "unavailable",
          currency: cfg.currency || "EUR",
          windows: windows,
          reason: "Tarif Bleu Base non chargé dans le catalogue hub.",
          profileId: cfg.activeId,
        };
      }
      return {
        mode: "catalog",
        currency: cfg.currency || "EUR",
        windows: built,
        reason: null,
        profileId: "trv_base",
      };
    }
    if (cfg.activeId === "trv_hphc") {
      const built = hphcWindows(cfg);
      if (!built) {
        return {
          mode: "unavailable",
          currency: cfg.currency || "EUR",
          windows: windows,
          reason: "Tarif Bleu HC/HP non chargé dans le catalogue hub.",
          profileId: cfg.activeId,
        };
      }
      return {
        mode: "catalog",
        currency: cfg.currency || "EUR",
        windows: built,
        reason: null,
        profileId: "trv_hphc",
      };
    }
    if (cfg.activeId === "trv_tempo") {
      const rates = cfg.profiles.trv_tempo && cfg.profiles.trv_tempo.ratesByColor;
      if (!rates) {
        return {
          mode: "unavailable",
          currency: cfg.currency || "EUR",
          windows: windows,
          reason: "Grille Tempo non chargée dans le catalogue hub.",
          profileId: cfg.activeId,
        };
      }
      return {
        mode: "tempo",
        currency: cfg.currency || "EUR",
        windows: windows,
        reason: null,
        profileId: "trv_tempo",
        tempo: {
          ratesByColor: rates,
          byDate: (cfg.tempoCalendar && cfg.tempoCalendar.byDate) || {},
          timezone: cfg.timezone || "Europe/Paris",
        },
      };
    }
    return {
      mode: "unavailable",
      currency: cfg.currency || "EUR",
      windows: windows,
      reason: "Profil actif inconnu.",
      profileId: cfg.activeId,
    };
  }

  function costingConfig(config) {
    const migrated = global.WattcycleSubscriptionMigrate.migrate(config);
    const resolved = resolvePricing(migrated);
    const out = {
      currency: resolved.currency,
      windows: resolved.windows,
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
