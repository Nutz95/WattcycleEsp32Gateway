(function (global) {
  /// Running sum of per-bucket values (bars / overlays).
  function cumulativePositive(values) {
    const out = [];
    let sum = 0;
    (values || []).forEach(function (value) {
      const n = Number(value);
      sum += Number.isFinite(n) && n > 0 ? n : 0;
      out.push(sum);
    });
    return out;
  }

  global.WattcycleReportsCumulative = {
    cumulativePositive: cumulativePositive,
  };
})(window);
