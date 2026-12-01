(function (global) {
  function enabledProfileIds(config) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    return global.WattcycleSubscriptionIds.PROFILE_IDS.filter(function (id) {
      return !!(cfg.enabled && cfg.enabled[id]);
    });
  }

  function countTempoIncompleteDays(subscription, days) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(subscription);
    let incomplete = 0;
    (days || []).forEach(function (date) {
      if (!date) return;
      const epoch = Date.parse(date + "T12:00:00Z");
      if (!Number.isFinite(epoch)) return;
      const priced = global.WattcycleTariffPriceAt.priceAt("trv_tempo", cfg, epoch);
      if (!priced || priced.incomplete) {
        incomplete += 1;
      }
    });
    return incomplete;
  }

  function costPlugsForProfile(subscription, profileId, plugDays, streamSinceYmd) {
    const draft = Object.assign({}, global.WattcycleSubscriptionMigrate.migrate(subscription), {
      activeId: profileId,
    });
    const view = global.WattcycleTariffPricingResolve.costingConfig(draft);
    if (view.meta && view.meta.mode === "unavailable") {
      return {
        profileId: profileId,
        unavailable: true,
        reason: view.meta.reason || "unavailable",
        energyCost: NaN,
        buckets: global.WattcycleReportsCosting.emptyBuckets(),
      };
    }
    const buckets = global.WattcycleReportsCosting.emptyBuckets();
    const memo = global.WattcycleReportsCostMemo;
    const configFp = memo ? memo.fingerprint(view) : "";
    (plugDays || []).forEach(function (day) {
      if (!day) return;
      const dayBuckets = memo
        ? memo.costPlugDay(view, day, streamSinceYmd, configFp, profileId)
        : global.WattcycleReportsCosting.costPlugDay(view, day, streamSinceYmd);
      global.WattcycleReportsCosting.mergeBuckets(buckets, dayBuckets);
    });
    return {
      profileId: profileId,
      unavailable: false,
      reason: null,
      energyCost: buckets.totalCost,
      buckets: buckets,
    };
  }

  function buildRow(cfg, id, plugDays, dateList, periodId, dayCount, streamSinceYmd) {
    const priced = costPlugsForProfile(cfg, id, plugDays, streamSinceYmd);
    const labels = global.WattcycleSubscriptionIds.PROFILE_LABELS;
    const incomplete =
      id === "trv_tempo" ? countTempoIncompleteDays(cfg, dateList) : 0;
    if (priced.unavailable) {
      return {
        profileId: id,
        label: labels[id] || id,
        unavailable: true,
        reason: priced.reason,
        energyCost: NaN,
        feeCost: NaN,
        total: NaN,
        vsActive: null,
        incompleteDays: incomplete,
        active: id === cfg.activeId,
      };
    }
    const monthly = global.WattcycleSubscriptionFeeProrata.profileFeePerMonth(cfg, id);
    const feeCost = cfg.includeSubscriptionFee
      ? global.WattcycleSubscriptionFeeProrata.feeForPeriod(monthly, periodId, dayCount)
      : 0;
    return {
      profileId: id,
      label: labels[id] || id,
      unavailable: false,
      reason: null,
      energyCost: priced.energyCost,
      feeCost: feeCost,
      total: priced.energyCost + feeCost,
      vsActive: null,
      incompleteDays: incomplete,
      active: id === cfg.activeId,
    };
  }

  function compare(subscription, plugDays, periodId, dayCount, streamSinceYmd) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(subscription);
    const ids = enabledProfileIds(cfg);
    const dateList = (plugDays || []).map(function (d) {
      return d && d.date;
    });
    const rows = ids.map(function (id) {
      return buildRow(cfg, id, plugDays, dateList, periodId, dayCount, streamSinceYmd);
    });
    const activeRow = rows.find(function (row) {
      return row.active && !row.unavailable && Number.isFinite(row.total);
    });
    rows.forEach(function (row) {
      if (!activeRow || row.unavailable || !Number.isFinite(row.total)) {
        row.vsActive = null;
        return;
      }
      row.vsActive = row.total - activeRow.total;
    });
    return {
      currency: cfg.currency || "EUR",
      activeId: cfg.activeId,
      includeSubscriptionFee: !!cfg.includeSubscriptionFee,
      rows: rows,
    };
  }

  global.WattcycleSubscriptionCompareRows = {
    enabledProfileIds: enabledProfileIds,
    compare: compare,
    countTempoIncompleteDays: countTempoIncompleteDays,
  };
})(window);
