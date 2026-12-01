(function (global) {
  async function paintLoadedPeriod(args) {
    const packRoll = global.WattcycleReportsPeriod.sumPackDays(args.packDays);
    const plugRoll = global.WattcycleReportsPeriod.sumPlugDays(args.plugDays);
    const costs = global.WattcycleReportsMonthCache
      ? await global.WattcycleReportsMonthCache.costPeriod(
          args.packDays,
          args.plugDays,
          args.pricingConfig,
          args.blocked,
          args.periodId
        )
      : global.WattcycleReportsPeriodLoad.applyCosts(
          args.packDays,
          args.plugDays,
          args.pricingConfig,
          args.blocked
        );
    global.WattcycleReportsPeriodLoad.syncPlugWhFromCost(plugRoll, costs.plugCost);
    global.WattcycleReportsComparePanel.notePeriod(
      args.plugDays,
      args.periodId,
      args.dayCount,
      costs.streamSinceYmd
    );
    args.renderFlow(packRoll, costs.flowCost, costs.ecoCost, costs.ecoMonthBars || null);
    args.renderPlugs(plugRoll, costs.plugCost);
    if (args.shouldRenderCompare && args.shouldRenderCompare()) {
      global.WattcycleReportsComparePanel.render(args.tariffConfig);
    }
    const pricingNote = args.blocked ? " Costing blocked: " + args.blocked : "";
    const streamNote = costs.streamSinceYmd
      ? " Stream-AC HC from " +
        global.WattcycleDateFormat.ymdToDmy(costs.streamSinceYmd) +
        " (1st Smart Meter day)."
      : " Stream-AC HC off (no Smart Meter history in range).";
    return (
      "Loaded " +
      args.packDays.filter(Boolean).length +
      "/" +
      args.dayCount +
      " pack days; plugs " +
      args.plugDays.filter(Boolean).length +
      "/" +
      args.dayCount +
      "." +
      pricingNote +
      (args.blocked ? "" : streamNote)
    );
  }

  global.WattcycleReportsPeriodPaint = {
    paintLoadedPeriod: paintLoadedPeriod,
  };
})(window);
