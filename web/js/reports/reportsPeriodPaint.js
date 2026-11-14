(function (global) {
  function paintLoadedPeriod(args) {
    const packRoll = global.WattcycleReportsPeriod.sumPackDays(args.packDays);
    const plugRoll = global.WattcycleReportsPeriod.sumPlugDays(args.plugDays);
    const costs = global.WattcycleReportsPeriodLoad.applyCosts(
      args.packDays,
      args.plugDays,
      args.pricingConfig,
      args.blocked
    );
    global.WattcycleReportsPeriodLoad.syncPlugWhFromCost(plugRoll, costs.plugCost);
    global.WattcycleReportsComparePanel.notePeriod(
      args.plugDays,
      args.periodId,
      args.dayCount
    );
    args.renderFlow(packRoll, costs.flowCost, costs.ecoCost);
    args.renderPlugs(plugRoll, costs.plugCost);
    global.WattcycleReportsComparePanel.render(args.tariffConfig);
    const pricingNote = args.blocked ? " Costing blocked: " + args.blocked : "";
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
      pricingNote
    );
  }

  global.WattcycleReportsPeriodPaint = {
    paintLoadedPeriod: paintLoadedPeriod,
  };
})(window);
