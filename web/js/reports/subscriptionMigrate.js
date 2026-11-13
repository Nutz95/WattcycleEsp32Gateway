(function (global) {
  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function emptyCatalogProfile() {
    return {
      rate: null,
      hp: null,
      hc: null,
      feePerMonth: null,
      effectiveFrom: null,
      ratesByColor: null,
    };
  }

  function defaultManualWindows() {
    return [
      {
        id: "default",
        from: "01-01",
        to: "12-31",
        bands: [
          {
            name: "HP",
            euroPerKwh: 0.2,
            intervals: [{ start: "06:00", end: "22:00" }],
          },
          {
            name: "HC",
            euroPerKwh: 0.12,
            intervals: [{ start: "22:00", end: "06:00" }],
          },
        ],
      },
    ];
  }

  function defaultSubscriptionConfig() {
    const ids = global.WattcycleSubscriptionIds.PROFILE_IDS;
    const enabled = {};
    ids.forEach(function (id) {
      enabled[id] = true;
    });
    return {
      currency: "EUR",
      timezone: global.WattcycleTariffTimezones.DEFAULT,
      powerKva: 9,
      includeSubscriptionFee: true,
      activeId: "manual_hphc",
      enabled: enabled,
      hcPresetId: "22-06",
      refreshHours: 12,
      tempoAnnounceLocalTime: "10:35",
      tempoJitterMinutes: 15,
      providers: global.WattcycleTariffProviderDefaults.defaultProviders(),
      profiles: {
        manual_hphc: { windows: defaultManualWindows() },
        trv_base: emptyCatalogProfile(),
        trv_hphc: emptyCatalogProfile(),
        trv_tempo: emptyCatalogProfile(),
      },
      catalogMeta: {
        fetchedAt: null,
        providerId: null,
        effectiveFrom: null,
        minEffectiveFrom: null,
        stale: false,
        powerKva: null,
      },
      tempoCalendar: {
        byDate: {},
        today: null,
        tomorrow: null,
        remaining: null,
        fetchedAt: null,
        source: null,
      },
    };
  }

  function isLegacyConfig(raw) {
    return (
      raw &&
      typeof raw === "object" &&
      Array.isArray(raw.windows) &&
      (!raw.profiles || typeof raw.profiles !== "object")
    );
  }

  function migrate(raw) {
    if (!raw || typeof raw !== "object") {
      return defaultSubscriptionConfig();
    }
    if (isLegacyConfig(raw)) {
      const next = defaultSubscriptionConfig();
      next.currency = typeof raw.currency === "string" ? raw.currency : "EUR";
      next.profiles.manual_hphc = { windows: clone(raw.windows) };
      next.hcPresetId = "custom";
      return next;
    }
    const base = defaultSubscriptionConfig();
    const out = Object.assign({}, base, clone(raw));
    out.enabled = Object.assign({}, base.enabled, raw.enabled || {});
    out.profiles = Object.assign({}, base.profiles, raw.profiles || {});
    if (!out.profiles.manual_hphc || !Array.isArray(out.profiles.manual_hphc.windows)) {
      out.profiles.manual_hphc = { windows: defaultManualWindows() };
    }
    out.providers = Array.isArray(raw.providers)
      ? clone(raw.providers)
      : base.providers;
    out.tempoCalendar = Object.assign({}, base.tempoCalendar, raw.tempoCalendar || {});
    out.catalogMeta = Object.assign({}, base.catalogMeta, raw.catalogMeta || {});
    if (!global.WattcycleSubscriptionIds.isProfileId(out.activeId)) {
      out.activeId = "manual_hphc";
    }
    if (!out.enabled[out.activeId]) {
      const ids = global.WattcycleSubscriptionIds.PROFILE_IDS;
      let fallback = null;
      for (let i = 0; i < ids.length; i += 1) {
        if (out.enabled[ids[i]]) {
          fallback = ids[i];
          break;
        }
      }
      out.activeId = fallback || out.activeId;
    }
    if (!global.WattcycleTariffTimezones.isKnownTimezone(out.timezone)) {
      out.timezone = global.WattcycleTariffTimezones.DEFAULT;
    }
    return out;
  }

  /// Shape expected by costing.js today: { currency, windows }.
  function costingView(config) {
    const cfg = migrate(config);
    const manual = cfg.profiles.manual_hphc;
    return {
      currency: cfg.currency || "EUR",
      windows: clone((manual && manual.windows) || defaultManualWindows()),
    };
  }

  global.WattcycleSubscriptionMigrate = {
    defaultSubscriptionConfig: defaultSubscriptionConfig,
    defaultManualWindows: defaultManualWindows,
    emptyCatalogProfile: emptyCatalogProfile,
    isLegacyConfig: isLegacyConfig,
    migrate: migrate,
    costingView: costingView,
  };
})(window);
