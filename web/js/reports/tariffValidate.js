(function (global) {
  const CURRENCY_RE = /^[A-Za-z]{3}$/;
  const KVA_OPTIONS = [3, 6, 9, 12, 15, 18, 24, 30, 36];

  function validateScalars(migrated) {
    const fail = global.WattcycleTariffValidateWindows.fail;
    const TIME_RE = global.WattcycleTariffValidateWindows.TIME_RE;
    const currency = String(migrated.currency || "").trim().toUpperCase();
    if (!CURRENCY_RE.test(currency)) {
      throw fail("Devise invalide (code ISO à 3 lettres, ex. EUR).");
    }
    if (!global.WattcycleTariffTimezones.isKnownTimezone(migrated.timezone)) {
      throw fail("Fuseau horaire inconnu.");
    }
    const powerKva = Number(migrated.powerKva);
    if (KVA_OPTIONS.indexOf(powerKva) < 0) {
      throw fail("Puissance souscrite invalide (3–36 kVA).");
    }
    const announce = String(migrated.tempoAnnounceLocalTime || "10:35").trim();
    if (!TIME_RE.test(announce)) {
      throw fail("Heure d’annonce Tempo : HH:MM.");
    }
    const jitter = Number(migrated.tempoJitterMinutes);
    if (!Number.isFinite(jitter) || jitter < 0 || jitter > 60) {
      throw fail("Jitter Tempo : 0–60 minutes.");
    }
    const refreshHours = Number(migrated.refreshHours);
    if (!Number.isFinite(refreshHours) || refreshHours < 1 || refreshHours > 48) {
      throw fail("Refresh catalogue : 1–48 heures.");
    }
    return {
      currency: currency,
      powerKva: powerKva,
      announce: announce,
      jitter: Math.round(jitter),
      refreshHours: Math.round(refreshHours),
    };
  }

  function validateEnabledActive(migrated) {
    const fail = global.WattcycleTariffValidateWindows.fail;
    const ids = global.WattcycleSubscriptionIds.PROFILE_IDS;
    const enabled = {};
    ids.forEach(function (id) {
      enabled[id] = !!(migrated.enabled && migrated.enabled[id]);
    });
    if (!enabled.manual_hphc && !enabled.trv_base && !enabled.trv_hphc && !enabled.trv_tempo) {
      throw fail("Activez au moins un type d’abonnement.");
    }
    const activeId = String(migrated.activeId || "manual_hphc");
    if (!global.WattcycleSubscriptionIds.isProfileId(activeId) || !enabled[activeId]) {
      throw fail("L’abonnement actif doit être coché dans la liste.");
    }
    return { enabled: enabled, activeId: activeId };
  }

  function assembleConfig(migrated, scalars, enabledActive, windows, providers, presetId) {
    return {
      currency: scalars.currency,
      timezone: migrated.timezone,
      powerKva: scalars.powerKva,
      includeSubscriptionFee: !!migrated.includeSubscriptionFee,
      activeId: enabledActive.activeId,
      enabled: enabledActive.enabled,
      hcPresetId: presetId,
      refreshHours: scalars.refreshHours,
      tempoAnnounceLocalTime: scalars.announce,
      tempoJitterMinutes: scalars.jitter,
      providers: providers,
      profiles: {
        manual_hphc: { windows: windows },
        trv_base: migrated.profiles.trv_base || global.WattcycleSubscriptionMigrate.emptyCatalogProfile(),
        trv_hphc: migrated.profiles.trv_hphc || global.WattcycleSubscriptionMigrate.emptyCatalogProfile(),
        trv_tempo: migrated.profiles.trv_tempo || global.WattcycleSubscriptionMigrate.emptyCatalogProfile(),
      },
      catalogMeta: migrated.catalogMeta || {
        fetchedAt: null,
        providerId: null,
        effectiveFrom: null,
        minEffectiveFrom: null,
        stale: false,
        powerKva: null,
      },
      tempoCalendar: migrated.tempoCalendar || {
        byDate: {},
        today: null,
        tomorrow: null,
        remaining: null,
        fetchedAt: null,
        source: null,
      },
    };
  }

  function validateConfig(config) {
    const migrated = global.WattcycleSubscriptionMigrate.migrate(config);
    const scalars = validateScalars(migrated);
    const enabledActive = validateEnabledActive(migrated);
    const preset = global.WattcycleHcPresets.findPreset(migrated.hcPresetId);
    const windows = global.WattcycleTariffValidateWindows.validateWindowsArray(
      migrated.profiles.manual_hphc.windows
    );
    const providers = global.WattcycleTariffValidateProviders.validateProviders(
      migrated.providers
    );
    return assembleConfig(migrated, scalars, enabledActive, windows, providers, preset.id);
  }

  global.WattcycleTariffValidate = {
    validateConfig: validateConfig,
    validateWindowsArray: function (raw) {
      return global.WattcycleTariffValidateWindows.validateWindowsArray(raw);
    },
    TIME_RE: global.WattcycleTariffValidateWindows.TIME_RE,
    MD_RE: global.WattcycleTariffValidateWindows.MD_RE,
  };
})(window);
