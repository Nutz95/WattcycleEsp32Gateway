(function (global) {
  /// Sum positive steps of SM today-active Wh counter (ignore midnight resets).
  function importWhFromCounter(smartPoints) {
    const points = smartPoints || [];
    let sum = 0;
    let saw = false;
    for (let i = 1; i < points.length; i += 1) {
      const prev = Number(points[i - 1].wh);
      const cur = Number(points[i].wh);
      if (!Number.isFinite(prev) || !Number.isFinite(cur)) continue;
      const delta = cur - prev;
      // Glitch / day-roll: skip drops and absurd jumps (>50 kWh between samples).
      if (delta < 0 || delta > 50000) continue;
      sum += delta;
      saw = true;
    }
    return saw ? sum : NaN;
  }

  global.WattcycleReportsSmMeterWh = {
    importWhFromCounter: importWhFromCounter,
  };
})(window);
