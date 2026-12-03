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
      args.packDays,
      args.periodId,
      args.dayCount
    );
    args.renderFlow(packRoll, costs.flowCost, costs.ecoCost, costs.ecoMonthBars || null);
    args.renderPlugs(plugRoll, costs.plugCost, costs.ledger || null);
    if (args.shouldRenderCompare && args.shouldRenderCompare()) {
      global.WattcycleReportsComparePanel.render(args.tariffConfig);
    }
    const pricingNote = args.blocked ? " Costing blocked: " + args.blocked : "";
    const ledger = costs.ledger;
    const smNote =
      !args.blocked && ledger
        ? " SM bill " +
          (Number.isFinite(ledger.billCost) ? ledger.billCost.toFixed(2) : "—") +
          " €; Stream credit " +
          (Number.isFinite(ledger.creditCost) ? ledger.creditCost.toFixed(2) : "—") +
          " €."
        : "";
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
      smNote
    );
  }

  global.WattcycleReportsPeriodPaint = {
    paintLoadedPeriod: paintLoadedPeriod,
  };
})(window);
