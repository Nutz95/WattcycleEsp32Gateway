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

  function catalogPath() {
    // Read-only GET — kVA is applied only via signed-in /api/tariff-refresh.
    return "/api/tariff-catalog";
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
    const prev = cfg.tempoCalendar || {};
    const byDate = Object.assign({}, prev.byDate || {});
    if (tempo.todayDate && tempo.today && tempo.today !== "unknown") {
      byDate[tempo.todayDate] = tempo.today;
    }
    if (tempo.tomorrowDate && tempo.tomorrow && tempo.tomorrow !== "unknown") {
      byDate[tempo.tomorrowDate] = tempo.tomorrow;
    }
    // Keep backfill (byDate history + predicted) — Sync only patches J / J+1.
    cfg.tempoCalendar = Object.assign({}, prev, {
      byDate: byDate,
      today: tempo.today && tempo.today !== "unknown" ? tempo.today : null,
      tomorrow: tempo.tomorrow && tempo.tomorrow !== "unknown" ? tempo.tomorrow : null,
      remaining: tempo.remaining || null,
      fetchedAt: epochToIso(tempo.fetchedAt) || new Date().toISOString(),
      source: tempo.source || null,
    });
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
    const catalog = await fetchJson(catalogPath());
    return mergeCatalog(next, catalog);
  }

  async function pullFromHub(config) {
    let next = global.WattcycleSubscriptionMigrate.migrate(config);
    const tempo = await fetchJson("/api/tempo");
    next = mergeTempo(next, tempo);
    const catalog = await fetchJson(catalogPath());
    next = mergeCatalog(next, catalog);
    // Merge history/predictions into byDate when the hub has backfilled.
    try {
      next = await global.WattcycleTariffTempoCalendar.pullCalendar(next);
    } catch (err) {
      const msg = err && err.message ? String(err.message) : "";
      // Empty/unavailable until first hub backfill is OK; hard HTTP errors surface.
      if (msg.indexOf("HTTP 404") >= 0 || msg.indexOf("calendar_encode") >= 0) {
        return next;
      }
      if (msg.indexOf("HTTP 5") >= 0 || msg.indexOf("HTTP 401") >= 0) {
        throw err;
      }
    }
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

  /// True when the browser copy has no catalog yet, is marked stale, or is older than 6 h.
  function needsPull(config) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const meta = cfg.catalogMeta || {};
    if (!meta.fetchedAt) {
      return true;
    }
    if (meta.stale) {
      return true;
    }
    const fetchedMs = Date.parse(meta.fetchedAt);
    if (!Number.isFinite(fetchedMs)) {
      return true;
    }
    const maxAgeMs = 6 * 60 * 60 * 1000;
    if (Date.now() - fetchedMs > maxAgeMs) {
      return true;
    }
    const tempo = cfg.tempoCalendar || {};
    if (!tempo.fetchedAt) {
      return true;
    }
    const tempoMs = Date.parse(tempo.fetchedAt);
    if (!Number.isFinite(tempoMs) || Date.now() - tempoMs > maxAgeMs) {
      return true;
    }
    return false;
  }

  /// After login: Refresh hub when stale/missing, Sync into IndexedDB, optional delayed re-Sync.
  async function bootstrapClientCatalog(config, options) {
    const opts = options || {};
    let next = global.WattcycleSubscriptionMigrate.migrate(config);
    const wantRefresh = !!opts.forceRefresh || needsPull(next);
    let refreshRequested = false;
    if (wantRefresh && !opts.skipRefresh) {
      try {
        await requestHubRefresh(next);
        refreshRequested = true;
      } catch (err) {
        refreshRequested = false;
      }
    }
    try {
      next = await pullFromHub(next);
    } catch (err) {
      return { config: next, refreshRequested: false, resyncMs: 0 };
    }
    return {
      config: next,
      refreshRequested: refreshRequested,
      resyncMs: refreshRequested ? 25000 : 0,
    };
  }

  global.WattcycleTariffHubSync = {
    mergeCatalog: mergeCatalog,
    mergeTempo: mergeTempo,
    pullCatalog: pullCatalog,
    pullFromHub: pullFromHub,
    requestHubRefresh: requestHubRefresh,
    powerKvaOf: powerKvaOf,
    needsPull: needsPull,
    bootstrapClientCatalog: bootstrapClientCatalog,
  };
})(window);
