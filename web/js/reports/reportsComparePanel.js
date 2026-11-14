(function (global) {
  let lastPlugDays = null;
  let lastPeriodId = "month";
  let lastDayCount = 0;

  function notePeriod(plugDays, periodId, dayCount) {
    lastPlugDays = plugDays || null;
    lastPeriodId = periodId || "month";
    lastDayCount = Number(dayCount) || 0;
  }

  function render(tariffConfig) {
    const host = document.getElementById("reportsCompareHost");
    if (!host || !global.WattcycleSubscriptionCompare) {
      return;
    }
    if (!tariffConfig || !lastPlugDays) {
      host.textContent = "Chargez une période (Refresh) pour comparer.";
      return;
    }
    const result = global.WattcycleSubscriptionCompare.compare(
      tariffConfig,
      lastPlugDays,
      lastPeriodId,
      lastDayCount
    );
    global.WattcycleSubscriptionCompare.renderTable(host, result);
  }

  global.WattcycleReportsComparePanel = {
    notePeriod: notePeriod,
    render: render,
  };
})(window);
