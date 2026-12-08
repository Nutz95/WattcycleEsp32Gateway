(function (global) {
  /// Day Ah from absolute XT369P capacity samples (handles mid-day counter reset).
  /// Returns production within the series only — never the raw lifetime reading.
  function dayAhFromCapacitySamples(samples) {
    const rows = (samples || []).filter(function (row) {
      return Number.isFinite(row.ah);
    });
    if (rows.length < 2) return 0;
    let baseline = rows[0].ah;
    let prev = rows[0].ah;
    let total = 0;
    for (let i = 1; i < rows.length; i += 1) {
      const ah = rows[i].ah;
      if (ah + 1e-6 < prev) {
        total += Math.max(0, prev - baseline);
        baseline = ah;
        prev = ah;
        continue;
      }
      prev = ah;
    }
    total += Math.max(0, prev - baseline);
    return total > 0 ? total : 0;
  }

  function integrateCurrentAh(samples) {
    let ah = 0;
    for (let i = 1; i < (samples || []).length; i += 1) {
      const prev = samples[i - 1];
      const cur = samples[i];
      const dtH = (cur.t - prev.t) / 3600000;
      if (dtH <= 0 || dtH > 1) continue;
      const amps = Number(prev.i);
      if (!Number.isFinite(amps) || amps <= 0) continue;
      ah += amps * dtH;
    }
    return ah;
  }

  function solarAhFromSeries(solar) {
    if (!solar || solar.length === 0) return 0;
    const withAh = solar.filter(function (row) {
      return Number.isFinite(row.ah);
    });
    if (withAh.length >= 2) {
      return dayAhFromCapacitySamples(withAh);
    }
    return integrateCurrentAh(solar);
  }

  global.WattcycleReportsSolarAhSeries = {
    dayAhFromCapacitySamples: dayAhFromCapacitySamples,
    solarAhFromSeries: solarAhFromSeries,
  };
})(window);
