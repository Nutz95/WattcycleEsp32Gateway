(function (global) {
  function finiteRate(value) {
    return value != null && value !== "" && Number.isFinite(Number(value));
  }

  function parseHm(text) {
    const parts = String(text || "0:0").split(":");
    return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
  }

  function inInterval(minute, start, end) {
    if (start === end) return true;
    if (start < end) return minute >= start && minute < end;
    return minute >= start || minute < end;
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
    return (
      y +
      "-" +
      String(m).padStart(2, "0") +
      "-" +
      String(d).padStart(2, "0")
    );
  }

  function localMinute(epochMs, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone || "Europe/Paris",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = fmt.formatToParts(new Date(epochMs));
    const map = {};
    parts.forEach(function (p) {
      map[p.type] = p.value;
    });
    return Number(map.hour) * 60 + Number(map.minute);
  }

  function isHcMinute(minute, hcStart, hcEnd) {
    return inInterval(minute, parseHm(hcStart || "22:00"), parseHm(hcEnd || "06:00"));
  }

  /// Resolve €/kWh + band name for a profile at epochMs. Null when incomplete.
  function priceAt(profileId, config, epochMs) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    const tz = cfg.timezone || "Europe/Paris";
    if (profileId === "manual_hphc") {
      const windows = (cfg.profiles.manual_hphc && cfg.profiles.manual_hphc.windows) || [];
      const band = global.WattcycleReportsCosting.bandAt({ windows: windows }, epochMs);
      if (!band) return null;
      return { band: band.name, euroPerKwh: Number(band.euroPerKwh), incomplete: false };
    }
    if (profileId === "trv_base") {
      const rate = cfg.profiles.trv_base && cfg.profiles.trv_base.rate;
      if (!finiteRate(rate)) return null;
      return { band: "Base", euroPerKwh: Number(rate), incomplete: false };
    }
    if (profileId === "trv_hphc") {
      const prof = cfg.profiles.trv_hphc || {};
      if (!finiteRate(prof.hp) || !finiteRate(prof.hc)) return null;
      const preset = global.WattcycleHcPresets.findPreset(cfg.hcPresetId);
      const intervals = (preset && preset.intervals) || [{ start: "22:00", end: "06:00" }];
      const minute = localMinute(epochMs, tz);
      let hc = false;
      intervals.forEach(function (iv) {
        if (isHcMinute(minute, iv.start, iv.end)) hc = true;
      });
      return {
        band: hc ? "HC" : "HP",
        euroPerKwh: hc ? Number(prof.hc) : Number(prof.hp),
        incomplete: false,
      };
    }
    if (profileId === "trv_tempo") {
      const rates = cfg.profiles.trv_tempo && cfg.profiles.trv_tempo.ratesByColor;
      const cal = cfg.tempoCalendar || {};
      if (!rates) return null;
      const key = tempoDateKey(epochMs, tz);
      const color = (cal.byDate && cal.byDate[key]) || null;
      if (!color) {
        return { band: "Tempo?", euroPerKwh: 0, incomplete: true };
      }
      const row = rates[color];
      if (!row) return { band: "Tempo?", euroPerKwh: 0, incomplete: true };
      const minute = localMinute(epochMs, tz);
      const hc = isHcMinute(minute, "22:00", "06:00");
      const rate = hc ? row.hc : row.hp;
      if (!finiteRate(rate)) return { band: "Tempo?", euroPerKwh: 0, incomplete: true };
      return {
        band: color + (hc ? "-HC" : "-HP"),
        euroPerKwh: Number(rate),
        incomplete: false,
      };
    }
    return null;
  }

  global.WattcycleTariffPriceAt = {
    tempoDateKey: tempoDateKey,
    priceAt: priceAt,
  };
})(window);
