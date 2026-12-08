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

  /// Aggregate daily rows into sorted month bags (year charts).
  /// addFn may mutate the bag or return the next bag value (scalars).
  function rollupByMonth(days, seedFn, addFn) {
    const byMonth = {};
    (days || []).filter(Boolean).forEach(function (day) {
      const key = monthKey(day.date);
      if (!byMonth[key]) byMonth[key] = seedFn();
      const next = addFn(byMonth[key], day);
      if (typeof next !== "undefined") byMonth[key] = next;
    });
    return Object.keys(byMonth)
      .sort()
      .map(function (key) {
        return { key: key, label: key.slice(5, 7), bag: byMonth[key] };
      });
  }

  /// Daily or month-rolled bar categories. mapDay(day) -> values object.
  function categoryBars(days, periodId, mapDay) {
    const daily = (days || []).filter(Boolean);
    if (periodId === "year") {
      return rollupByMonth(
        daily,
        function () {
          return mapDay(null);
        },
        function (bag, day) {
          const next = mapDay(day);
          Object.keys(next).forEach(function (name) {
            bag[name] = (bag[name] || 0) + (next[name] || 0);
          });
        }
      ).map(function (row) {
        return { label: row.label, values: row.bag };
      });
    }
    return daily.map(function (day) {
      return {
        label: chartAxisLabel(day.date, periodId),
        values: mapDay(day),
      };
    });
  }

  global.WattcycleReportsChartAxis = {
    chartAxisLabel: chartAxisLabel,
    monthKey: monthKey,
    rollupByMonth: rollupByMonth,
    categoryBars: categoryBars,
  };
})(window);
