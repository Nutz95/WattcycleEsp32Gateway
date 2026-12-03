(function (global) {
  let lastPackDays = null;
  let lastPeriodId = "month";
  let lastDayCount = 0;
  let cached = null;
  let renderToken = 0;

  function notePeriod(packDays, periodId, dayCount) {
    lastPackDays = packDays || null;
    lastPeriodId = periodId || "month";
    lastDayCount = Number(dayCount) || 0;
    cached = null;
  }

  function invalidate() {
    cached = null;
  }

  function cacheKey(tariffConfig) {
    const fp = global.WattcycleReportsCostMemo
      ? global.WattcycleReportsCostMemo.fingerprint(tariffConfig)
      : String(Date.now());
    return [fp, lastPeriodId, lastDayCount, lastPackDays ? lastPackDays.length : 0].join(
      "|"
    );
  }

  function paintHost(host, result) {
    global.WattcycleSubscriptionCompareTable.renderTable(host, result);
  }

  function render(tariffConfig) {
    const host = document.getElementById("reportsCompareHost");
    if (
      !host ||
      !global.WattcycleSubscriptionCompareRows ||
      !global.WattcycleSubscriptionCompareTable
    ) {
      return;
    }
    if (!tariffConfig || !lastPackDays) {
      host.textContent = "Chargez une période (Refresh) pour comparer.";
      return;
    }
    const key = cacheKey(tariffConfig);
    if (cached && cached.key === key) {
      paintHost(host, cached.result);
      return;
    }
    const token = ++renderToken;
    host.textContent =
      lastPeriodId === "year"
        ? "Calcul du comparatif (année)… l’UI reste utilisable."
        : "Calcul du comparatif…";
    global.setTimeout(function () {
      if (token !== renderToken) {
        return;
      }
      const result = global.WattcycleSubscriptionCompareRows.compare(
        tariffConfig,
        lastPackDays,
        lastPeriodId,
        lastDayCount
      );
      if (token !== renderToken) {
        return;
      }
      cached = { key: key, result: result };
      paintHost(host, result);
    }, 0);
  }

  global.WattcycleReportsComparePanel = {
    notePeriod: notePeriod,
    invalidate: invalidate,
    render: render,
  };
})(window);
