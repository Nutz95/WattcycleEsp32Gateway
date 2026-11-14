(function (global) {
  /// Compact X-axis label for Reports bars (avoid repeating /MM on phones).
  function chartAxisLabel(ymd, periodId) {
    const text = String(ymd || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return text;
    }
    const dd = text.slice(8, 10);
    const mm = text.slice(5, 7);
    if (periodId === "month" || periodId === "week") {
      return String(Number(dd));
    }
    if (periodId === "year") {
      return mm;
    }
    return dd + "/" + mm;
  }

  /// Month key YYYY-MM from a day key.
  function monthKey(ymd) {
    const text = String(ymd || "");
    return text.length >= 7 ? text.slice(0, 7) : text;
  }

  global.WattcycleReportsChartAxis = {
    chartAxisLabel: chartAxisLabel,
    monthKey: monthKey,
  };
})(window);
