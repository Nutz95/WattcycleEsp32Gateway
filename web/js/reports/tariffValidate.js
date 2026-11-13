(function (global) {
  const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const MD_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const CURRENCY_RE = /^[A-Za-z]{3}$/;
  const URL_RE = new RegExp("^https?" + ":" + "\\/\\/.+", "i");

  function fail(message) {
    const err = new Error(message);
    err.code = "tariff_invalid";
    return err;
  }

  function mdToOrdinal(md) {
    const parts = String(md).split("-");
    return Number(parts[0]) * 100 + Number(parts[1]);
  }

  function windowsOverlap(a, b) {
    const aFrom = mdToOrdinal(a.from);
    const aTo = mdToOrdinal(a.to);
    const bFrom = mdToOrdinal(b.from);
    const bTo = mdToOrdinal(b.to);
    if (aFrom <= aTo && bFrom <= bTo) {
      return aFrom <= bTo && bFrom <= aTo;
    }
    return true;
  }

  function validateWindowsArray(rawWindows) {
    if (!Array.isArray(rawWindows) || rawWindows.length === 0) {
      throw fail("Ajoutez au moins une période de validité (profil manuel).");
    }
    if (rawWindows.length > 12) {
      throw fail("Maximum 12 périodes de validité.");
    }
    const windows = [];
    for (let w = 0; w < rawWindows.length; w += 1) {
      const win = rawWindows[w] || {};
      const from = String(win.from || "").trim();
      const to = String(win.to || "").trim();
      if (!MD_RE.test(from) || !MD_RE.test(to)) {
        throw fail("Période " + (w + 1) + " : dates au format MM-JJ (ex. 01-01).");
      }
      if (!Array.isArray(win.bands) || win.bands.length === 0) {
        throw fail("Période " + (w + 1) + " : au moins une bande (HP/HC…).");
      }
      if (win.bands.length > 8) {
        throw fail("Période " + (w + 1) + " : maximum 8 bandes.");
      }
      const bands = [];
      for (let b = 0; b < win.bands.length; b += 1) {
        const band = win.bands[b] || {};
        const name = String(band.name || "").trim();
        if (!name || name.length > 16) {
          throw fail("Bande " + (b + 1) + " : nom requis (max 16 caractères).");
        }
        const rate = Number(band.euroPerKwh);
        if (!Number.isFinite(rate) || rate < 0 || rate > 5) {
          throw fail("Bande « " + name + " » : prix entre 0 et 5 €/kWh.");
        }
        if (!Array.isArray(band.intervals) || band.intervals.length === 0) {
          throw fail("Bande « " + name + " » : au moins un créneau horaire.");
        }
        if (band.intervals.length > 8) {
          throw fail("Bande « " + name + " » : maximum 8 créneaux.");
        }
        const intervals = [];
        for (let i = 0; i < band.intervals.length; i += 1) {
          const start = String((band.intervals[i] || {}).start || "").trim();
          const end = String((band.intervals[i] || {}).end || "").trim();
          if (!TIME_RE.test(start) || !TIME_RE.test(end)) {
            throw fail("Bande « " + name + " » : horaires HH:MM (00–23).");
          }
          if (start === end) {
            throw fail("Bande « " + name + " » : début et fin identiques interdits.");
          }
          intervals.push({ start: start, end: end });
        }
        bands.push({
          name: name,
          euroPerKwh: Math.round(rate * 10000) / 10000,
          intervals: intervals,
        });
      }
      const normalized = {
        id: String(win.id || "w" + (w + 1)),
        from: from,
        to: to,
        bands: bands,
      };
      for (let prev = 0; prev < windows.length; prev += 1) {
        if (windowsOverlap(windows[prev], normalized)) {
          throw fail("Les périodes " + (prev + 1) + " et " + (w + 1) + " se chevauchent.");
        }
      }
      windows.push(normalized);
    }
    return windows;
  }

  function validateProviders(rawProviders) {
    if (!Array.isArray(rawProviders) || rawProviders.length === 0) {
      throw fail("Ajoutez au moins un provider tarifaire.");
    }
    if (rawProviders.length > 8) {
      throw fail("Maximum 8 providers.");
    }
    const providers = [];
    const seen = {};
    for (let i = 0; i < rawProviders.length; i += 1) {
      const row = rawProviders[i] || {};
      const id = String(row.id || "").trim();
      if (!id || id.length > 32) {
        throw fail("Provider " + (i + 1) + " : id requis (max 32).");
      }
      if (seen[id]) {
        throw fail("Provider id dupliqué : " + id);
      }
      seen[id] = true;
      const baseUrl = String(row.baseUrl || "").trim();
      if (!URL_RE.test(baseUrl)) {
        throw fail("Provider « " + id + " » : baseUrl http(s) invalide.");
      }
      const priority = Number(row.priority);
      if (!Number.isFinite(priority) || priority < 1 || priority > 99) {
        throw fail("Provider « " + id + " » : priority 1–99.");
      }
      providers.push({
        id: id,
        kind: String(row.kind || "tempo").slice(0, 32),
        label: String(row.label || id).slice(0, 64),
        baseUrl: baseUrl.replace(/\/$/, ""),
        enabled: !!row.enabled,
        priority: Math.round(priority),
      });
    }
    return providers;
  }

  function validateConfig(config) {
    const migrated = global.WattcycleSubscriptionMigrate.migrate(config);
    const currency = String(migrated.currency || "").trim().toUpperCase();
    if (!CURRENCY_RE.test(currency)) {
      throw fail("Devise invalide (code ISO à 3 lettres, ex. EUR).");
    }
    if (!global.WattcycleTariffTimezones.isKnownTimezone(migrated.timezone)) {
      throw fail("Fuseau horaire inconnu.");
    }
    const powerKva = Number(migrated.powerKva);
    if ([3, 6, 9, 12, 15, 18, 24, 30, 36].indexOf(powerKva) < 0) {
      throw fail("Puissance souscrite invalide (3–36 kVA).");
    }
    const ids = global.WattcycleSubscriptionIds.PROFILE_IDS;
    const enabled = {};
    ids.forEach(function (id) {
      enabled[id] = !!(migrated.enabled && migrated.enabled[id]);
    });
    if (!enabled.manual_hphc && !enabled.trv_base && !enabled.trv_hphc && !enabled.trv_tempo) {
      throw fail("Activez au moins un type d’abonnement.");
    }
    let activeId = String(migrated.activeId || "manual_hphc");
    if (!global.WattcycleSubscriptionIds.isProfileId(activeId) || !enabled[activeId]) {
      throw fail("L’abonnement actif doit être coché dans la liste.");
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
    const preset = global.WattcycleHcPresets.findPreset(migrated.hcPresetId);
    const windows = validateWindowsArray(migrated.profiles.manual_hphc.windows);
    const providers = validateProviders(migrated.providers);
    return {
      currency: currency,
      timezone: migrated.timezone,
      powerKva: powerKva,
      includeSubscriptionFee: !!migrated.includeSubscriptionFee,
      activeId: activeId,
      enabled: enabled,
      hcPresetId: preset.id,
      refreshHours: Math.round(refreshHours),
      tempoAnnounceLocalTime: announce,
      tempoJitterMinutes: Math.round(jitter),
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

  global.WattcycleTariffValidate = {
    validateConfig: validateConfig,
    validateWindowsArray: validateWindowsArray,
    TIME_RE: TIME_RE,
    MD_RE: MD_RE,
  };
})(window);
