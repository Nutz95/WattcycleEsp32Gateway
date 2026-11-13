(function (global) {
  function epochToIso(epoch) {
    const n = Number(epoch);
    if (!Number.isFinite(n) || n <= 0) {
      return null;
    }
    return new Date(n * 1000).toISOString();
  }

  function powerKvaOf(config) {
    const n = Number(config && config.powerKva);
    if ([3, 6, 9, 12, 15, 18, 24, 30, 36].indexOf(n) >= 0) {
      return n;
    }
    return 9;
  }

  function catalogPath(config) {
    return "/api/tariff-catalog?powerKva=" + encodeURIComponent(String(powerKvaOf(config)));
  }

  function mergeCatalog(config, catalog) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    if (!catalog || typeof catalog !== "object") {
      return cfg;
    }
    const fetchedAt = epochToIso(catalog.fetchedAt) || new Date().toISOString();
    cfg.catalogMeta = {
      fetchedAt: fetchedAt,
      providerId: catalog.providerId || "hub",
      effectiveFrom: catalog.effectiveFrom || null,
      minEffectiveFrom: catalog.minEffectiveFrom || null,
      stale: !!catalog.stale,
      powerKva: Number(catalog.powerKva) || powerKvaOf(cfg),
    };
    if (catalog.base && catalog.base.ok) {
      cfg.profiles.trv_base = {
        rate: Number(catalog.base.rate),
        hp: null,
        hc: null,
        feePerMonth: Number(catalog.base.feePerMonth) || null,
        effectiveFrom: catalog.effectiveFrom || null,
        ratesByColor: null,
      };
    }
    if (catalog.hphc && catalog.hphc.ok) {
      cfg.profiles.trv_hphc = {
        rate: null,
        hp: Number(catalog.hphc.hp),
        hc: Number(catalog.hphc.hc),
        feePerMonth: Number(catalog.hphc.feePerMonth) || null,
        effectiveFrom: catalog.effectiveFrom || null,
        ratesByColor: null,
      };
    }
    if (catalog.tempo && catalog.tempo.ok) {
      cfg.profiles.trv_tempo = {
        rate: null,
        hp: null,
        hc: null,
        feePerMonth: Number(catalog.tempo.feePerMonth) || null,
        effectiveFrom: catalog.effectiveFrom || null,
        ratesByColor: {
          blue: { hp: Number(catalog.tempo.blue.hp), hc: Number(catalog.tempo.blue.hc) },
          white: { hp: Number(catalog.tempo.white.hp), hc: Number(catalog.tempo.white.hc) },
          red: { hp: Number(catalog.tempo.red.hp), hc: Number(catalog.tempo.red.hc) },
        },
      };
    }
    return cfg;
  }

  function mergeTempo(config, tempo) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    if (!tempo || typeof tempo !== "object") {
      return cfg;
    }
    const byDate = Object.assign({}, (cfg.tempoCalendar && cfg.tempoCalendar.byDate) || {});
    if (tempo.todayDate && tempo.today && tempo.today !== "unknown") {
      byDate[tempo.todayDate] = tempo.today;
    }
    if (tempo.tomorrowDate && tempo.tomorrow && tempo.tomorrow !== "unknown") {
      byDate[tempo.tomorrowDate] = tempo.tomorrow;
    }
    cfg.tempoCalendar = {
      byDate: byDate,
      today: tempo.today && tempo.today !== "unknown" ? tempo.today : null,
      tomorrow: tempo.tomorrow && tempo.tomorrow !== "unknown" ? tempo.tomorrow : null,
      remaining: tempo.remaining || null,
      fetchedAt: epochToIso(tempo.fetchedAt) || new Date().toISOString(),
      source: tempo.source || null,
    };
    return cfg;
  }

  async function fetchJson(path) {
    const res = await fetch(path, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) {
      throw new Error(path + " HTTP " + res.status);
    }
    return res.json();
  }

  async function pullCatalog(config) {
    const next = global.WattcycleSubscriptionMigrate.migrate(config);
    const catalog = await fetchJson(catalogPath(next));
    return mergeCatalog(next, catalog);
  }

  async function pullFromHub(config) {
    let next = global.WattcycleSubscriptionMigrate.migrate(config);
    const tempo = await fetchJson("/api/tempo");
    next = mergeTempo(next, tempo);
    const catalog = await fetchJson(catalogPath(next));
    next = mergeCatalog(next, catalog);
    return next;
  }

  async function requestHubRefresh(config) {
    const kva = powerKvaOf(config);
    const res = await fetch("/api/tariff-refresh?powerKva=" + encodeURIComponent(String(kva)), {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error("refresh HTTP " + res.status);
    }
    return res.json();
  }

  global.WattcycleTariffHubSync = {
    mergeCatalog: mergeCatalog,
    mergeTempo: mergeTempo,
    pullCatalog: pullCatalog,
    pullFromHub: pullFromHub,
    requestHubRefresh: requestHubRefresh,
    powerKvaOf: powerKvaOf,
  };
})(window);
