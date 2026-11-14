(function (global) {
  function applyCosts(packDays, plugDays, pricingConfig, blocked) {
    const flowCost = global.WattcycleReportsCosting.emptyBuckets();
    const ecoCost = global.WattcycleReportsCosting.emptyBuckets();
    const plugCost = global.WattcycleReportsCosting.emptyBuckets();
    if (!blocked) {
      packDays.forEach(function (day) {
        if (!day) return;
        global.WattcycleReportsCosting.mergeBuckets(
          flowCost,
          global.WattcycleReportsCosting.costPackDay(pricingConfig, day)
        );
        global.WattcycleReportsCosting.mergeBuckets(
          ecoCost,
          global.WattcycleReportsCosting.costEcoDay(pricingConfig, day)
        );
      });
      plugDays.forEach(function (day) {
        if (!day) return;
        global.WattcycleReportsCosting.mergeBuckets(
          plugCost,
          global.WattcycleReportsCosting.costPlugDay(pricingConfig, day)
        );
      });
    }
    return { flowCost: flowCost, ecoCost: ecoCost, plugCost: plugCost };
  }

  function syncPlugWhFromCost(plugRoll, plugCost) {
    let pricedWh = 0;
    (plugRoll.plugs || []).forEach(function (plug) {
      const equip = plugCost.byEquipment["plug:" + plug.id];
      if (equip && equip.wh > 0) {
        plug.wh = equip.wh;
      }
      pricedWh += plug.wh || 0;
    });
    plugRoll.totalWh = pricedWh;
  }

  async function loadPeriodDays(bounds, fetchPackDay, fetchPlugDay, onTick) {
    const packDays = await global.WattcycleReportsPeriod.mapPool(
      bounds.days,
      3,
      async function (date) {
        const day = await fetchPackDay(date);
        onTick("pack");
        return day;
      }
    );
    const plugDays = await global.WattcycleReportsPeriod.mapPool(
      bounds.days,
      3,
      async function (date) {
        const day = await fetchPlugDay(date);
        onTick("plugs");
        return day;
      }
    );
    return { packDays: packDays, plugDays: plugDays };
  }

  global.WattcycleReportsPeriodLoad = {
    applyCosts: applyCosts,
    syncPlugWhFromCost: syncPlugWhFromCost,
    loadPeriodDays: loadPeriodDays,
  };
})(window);
