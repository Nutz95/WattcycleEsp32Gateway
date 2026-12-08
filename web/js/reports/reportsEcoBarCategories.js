(function (global) {
  function bucketsToHpHc(buckets) {
    const byBand = (buckets && buckets.byBand) || {};
    let hp = 0;
    let hc = 0;
    let total = buckets && Number(buckets.totalWh) ? buckets.totalWh : 0;
    Object.keys(byBand).forEach(function (name) {
      const upper = String(name).toUpperCase();
      const wh = byBand[name].wh || 0;
      if (upper === "HP" || upper.endsWith("-HP")) hp += wh;
      if (upper === "HC" || upper.endsWith("-HC")) hc += wh;
    });
    return {
      HP: hp,
      HC: hc,
      other: Math.max(0, total - hp - hc),
    };
  }

  function costEco(pricingConfig, day, configFp) {
    const memo = global.WattcycleReportsCostMemo;
    if (memo) {
      return memo.costEcoDay(pricingConfig, day, configFp);
    }
    return global.WattcycleReportsCosting.costEcoDay(pricingConfig, day);
  }

  /// Build Eco AC-in stacked bar categories for the selected Reports period.
  function buildEcoBarCategories(days, periodId, pricingConfig) {
    const memo = global.WattcycleReportsCostMemo;
    const configFp = memo ? memo.fingerprint(pricingConfig) : "";
    return global.WattcycleReportsChartAxis.categoryBars(
      days,
      periodId,
      function (day) {
        if (!day) return { HP: 0, HC: 0, other: 0 };
        return bucketsToHpHc(costEco(pricingConfig, day, configFp));
      }
    );
  }

  global.WattcycleReportsEcoBarCategories = {
    bucketsToHpHc: bucketsToHpHc,
    buildEcoBarCategories: buildEcoBarCategories,
  };
})(window);
