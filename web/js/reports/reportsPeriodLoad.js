(function (global) {
  function applyCosts(packDays, plugDays, pricingConfig, blocked) {
    const costing = global.WattcycleReportsCosting;
    const ledgerApi = global.WattcycleReportsGridLedger;
    const flowCost = costing.emptyBuckets();
    const ecoCost = costing.emptyBuckets();
    const streamSinceYmd =
      global.WattcycleReportsStreamFeedSince.earliestSmartMeterDay(packDays);
    let ledger = ledgerApi.emptyLedger();
    if (!blocked) {
      const memo = global.WattcycleReportsCostMemo;
      const configFp = memo ? memo.fingerprint(pricingConfig) : "";
      packDays.forEach(function (day) {
        if (!day) return;
        costing.mergeBuckets(
          flowCost,
          memo
            ? memo.costPackDay(pricingConfig, day, configFp)
            : costing.costPackDay(pricingConfig, day)
        );
        costing.mergeBuckets(
          ecoCost,
          memo
            ? memo.costEcoDay(pricingConfig, day, configFp)
            : costing.costEcoDay(pricingConfig, day)
        );
      });
      ledger = ledgerApi.buildPeriodLedger(
        pricingConfig,
        packDays,
        plugDays,
        streamSinceYmd
      );
    }
    return {
      flowCost: flowCost,
      ecoCost: ecoCost,
      plugCost: ledgerApi.billablePlugBuckets(ledger),
      ledger: ledger,
      streamSinceYmd: streamSinceYmd,
    };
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
