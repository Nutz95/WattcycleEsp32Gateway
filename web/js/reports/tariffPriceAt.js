(function (global) {
  const time = global.WattcycleTariffTimeUtils;

  function finiteRate(value) {
    return value != null && value !== "" && Number.isFinite(Number(value));
  }

  /// Tempo day key for an instant: day rolls at 06:00 in the given IANA zone.
  function tempoDateKey(epochMs, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = fmt.formatToParts(new Date(epochMs));
    const map = {};
    parts.forEach(function (p) {
      map[p.type] = p.value;
    });
    let y = Number(map.year);
    let m = Number(map.month);
    let d = Number(map.day);
    const minute = Number(map.hour) * 60 + Number(map.minute);
    if (minute < 6 * 60) {
      const prev = new Date(Date.UTC(y, m - 1, d));
      prev.setUTCDate(prev.getUTCDate() - 1);
      y = prev.getUTCFullYear();
      m = prev.getUTCMonth() + 1;
      d = prev.getUTCDate();
    }
    return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }

  function priceManual(cfg, epochMs) {
    const windows = (cfg.profiles.manual_hphc && cfg.profiles.manual_hphc.windows) || [];
    const band = global.WattcycleReportsCosting.bandAt(
      { windows: windows, timezone: cfg.timezone || "Europe/Paris" },
      epochMs
    );
    if (!band) return null;
    return { band: band.name, euroPerKwh: Number(band.euroPerKwh), incomplete: false };
  }

  function priceBase(cfg) {
    const rate = cfg.profiles.trv_base && cfg.profiles.trv_base.rate;
    if (!finiteRate(rate)) return null;
    return { band: "Base", euroPerKwh: Number(rate), incomplete: false };
  }

  function priceHphc(cfg, epochMs, tz) {
    const prof = cfg.profiles.trv_hphc || {};
    if (!finiteRate(prof.hp) || !finiteRate(prof.hc)) return null;
    const preset = global.WattcycleHcPresets.findPreset(cfg.hcPresetId);
    const intervals = global.WattcycleHcPresets.hcIntervalsOf(preset);
    const minute = time.localMinute(epochMs, tz);
    let hc = false;
    intervals.forEach(function (iv) {
      if (time.isHcMinute(minute, iv.start, iv.end)) hc = true;
    });
    return {
      band: hc ? "HC" : "HP",
      euroPerKwh: hc ? Number(prof.hc) : Number(prof.hp),
      incomplete: false,
    };
  }

  function priceTempo(cfg, epochMs, tz) {
    const rates = cfg.profiles.trv_tempo && cfg.profiles.trv_tempo.ratesByColor;
    const cal = cfg.tempoCalendar || {};
    if (!rates) return null;
    const key = tempoDateKey(epochMs, tz);
    const color = (cal.byDate && cal.byDate[key]) || null;
    if (!color) {
      return { band: "Tempo?", euroPerKwh: 0, color: null, incomplete: true };
    }
    const row = rates[color];
    if (!row) return { band: "Tempo?", euroPerKwh: 0, color: color, incomplete: true };
    const minute = time.localMinute(epochMs, tz);
    // Tempo Bleu HC is fixed by EDF — not the TRV HC/HP preset.
    const TEMPO_HC = { start: "22:00", end: "06:00" };
    const hc = time.isHcMinute(minute, TEMPO_HC.start, TEMPO_HC.end);
    const rate = hc ? row.hc : row.hp;
    if (!finiteRate(rate)) {
      return { band: "Tempo?", euroPerKwh: 0, color: color, incomplete: true };
    }
    return {
      band: hc ? "HC" : "HP",
      color: color,
      euroPerKwh: Number(rate),
      incomplete: false,
    };
  }

  /// Resolve €/kWh + band name for a profile at epochMs. Null when incomplete.
  function priceAt(profileId, config, epochMs) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const tz = cfg.timezone || "Europe/Paris";
    if (profileId === "manual_hphc") return priceManual(cfg, epochMs);
    if (profileId === "trv_base") return priceBase(cfg);
    if (profileId === "trv_hphc") return priceHphc(cfg, epochMs, tz);
    if (profileId === "trv_tempo") return priceTempo(cfg, epochMs, tz);
    return null;
  }

  global.WattcycleTariffPriceAt = {
    tempoDateKey: tempoDateKey,
    priceAt: priceAt,
  };
})(window);
