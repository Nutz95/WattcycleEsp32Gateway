(function (global) {
  function renderFlowCharts(roll, pricingConfig, periodId, ecoMonthBars, ecoCostOpt) {
    const currency = (pricingConfig && pricingConfig.currency) || "EUR";
    const daily = (roll.days || []).filter(Boolean);
    const cats =
      periodId === "year" && ecoMonthBars && ecoMonthBars.length
        ? ecoMonthBars
        : global.WattcycleReportsEcoBarCategories.buildEcoBarCategories(
            daily,
            periodId,
            pricingConfig
          );
    global.WattcycleReportsBars.drawCategoryBars(
      document.getElementById("chartRepFlowBars"),
      cats,
      {
        bands: ["HP", "HC", "other"],
        bandColors: global.WattcycleReportsBandColors.hpHcOther,
        legend: true,
        emptyLabel: "No Eco AC-in energy",
      }
    );
    let ecoRoll = ecoCostOpt || null;
    if (!ecoRoll) {
      const memo = global.WattcycleReportsCostMemo;
      const configFp = memo ? memo.fingerprint(pricingConfig) : "";
      ecoRoll = global.WattcycleReportsCosting.emptyBuckets();
      daily.forEach(function (day) {
        global.WattcycleReportsCosting.mergeBuckets(
          ecoRoll,
          memo
            ? memo.costEcoDay(pricingConfig, day, configFp)
            : global.WattcycleReportsCosting.costEcoDay(pricingConfig, day)
        );
      });
    }
    const slices = Object.keys(ecoRoll.byBand).map(function (name) {
      return { label: name, value: ecoRoll.byBand[name].cost };
    });
    global.WattcycleReportsPie.drawPie(document.getElementById("chartRepFlowPie"), slices, {
      unit: " " + currency,
      digits: 2,
      emptyLabel: "No priced energy",
    });
    return ecoRoll;
  }

  global.WattcycleReportsFlowCharts = {
    renderFlowCharts: renderFlowCharts,
  };
})(window);
