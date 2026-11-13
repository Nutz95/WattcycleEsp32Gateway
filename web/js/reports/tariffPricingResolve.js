(function (global) {
  /// Resolve what Reports may cost today. Catalog pricing waits for hub sync (P1).
  function resolvePricing(config) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const windows = (cfg.profiles.manual_hphc && cfg.profiles.manual_hphc.windows) || [];
    if (cfg.activeId === "manual_hphc") {
      return {
        mode: "manual",
        currency: cfg.currency || "EUR",
        windows: JSON.parse(JSON.stringify(windows)),
        reason: null,
      };
    }
    if (cfg.catalogMeta && cfg.catalogMeta.fetchedAt) {
      return {
        mode: "catalog_pending",
        currency: cfg.currency || "EUR",
        windows: JSON.parse(JSON.stringify(windows)),
        reason:
          "Grille catalogue synchronisée mais le costing TRV/Tempo n’est pas encore branché — Reports utilise le profil manuel en attendant P2.",
      };
    }
    return {
      mode: "unavailable",
      currency: cfg.currency || "EUR",
      windows: JSON.parse(JSON.stringify(windows)),
      reason:
        "Abonnement actif = " +
        (global.WattcycleSubscriptionIds.PROFILE_LABELS[cfg.activeId] || cfg.activeId) +
        ". Catalogue non synchronisé (hub P1). Reports ne facture pas sous ce barème ; basculez sur Manuel HC/HP ou attendez le sync.",
    };
  }

  function costingConfig(config) {
    const resolved = resolvePricing(config);
    return { currency: resolved.currency, windows: resolved.windows, meta: resolved };
  }

  global.WattcycleTariffPricingResolve = {
    resolvePricing: resolvePricing,
    costingConfig: costingConfig,
  };
})(window);
