(function (global) {
  async function fetchPackDay(date) {
    try {
      const csv = await global.WattcycleHistoryDayCache.fetchDayCsv(
        "pack",
        date,
        "/api/history/day"
      );
      return global.WattcycleReportsDayAggregate.aggregatePackDay(csv, date);
    } catch (error) {
      return null;
    }
  }

  async function fetchPlugDay(date) {
    try {
      const csv = await global.WattcycleHistoryDayCache.fetchDayCsv(
        "plugs",
        date,
        "/api/history/plugs/day"
      );
      return global.WattcycleReportsPlugEnergy.aggregatePlugsDay(csv, date);
    } catch (error) {
      return null;
    }
  }

  function makeProgressTick(setLoading, totalSteps, fromLabel, toLabel) {
    let doneSteps = 0;
    return function (kind) {
      doneSteps += 1;
      setLoading(
        true,
        doneSteps,
        totalSteps,
        "Loading " +
          kind +
          "… " +
          doneSteps +
          "/" +
          totalSteps +
          " (" +
          fromLabel +
          " → " +
          toLabel +
          ")"
      );
    };
  }

  global.WattcycleReportsPeriodFetch = {
    fetchPackDay: fetchPackDay,
    fetchPlugDay: fetchPlugDay,
    makeProgressTick: makeProgressTick,
  };
})(window);
