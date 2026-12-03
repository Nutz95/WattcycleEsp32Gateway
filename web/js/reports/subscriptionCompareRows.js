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

  function costSmBillForProfile(subscription, profileId, packDays) {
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
        creditCost: NaN,
      };
    }
    const bill = global.WattcycleReportsGridLedger.costSmBillPeriod(view, packDays);
    return {
      profileId: profileId,
      unavailable: false,
      reason: null,
      energyCost: bill.billCost,
      creditCost: bill.creditCost,
    };
  }

  function buildRow(cfg, id, packDays, dateList, periodId, dayCount) {
    const priced = costSmBillForProfile(cfg, id, packDays);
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
        creditCost: NaN,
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
    const netEnergy = priced.energyCost + (priced.creditCost || 0);
    return {
      profileId: id,
      label: labels[id] || id,
      unavailable: false,
      reason: null,
      energyCost: priced.energyCost,
      creditCost: priced.creditCost,
      feeCost: feeCost,
      total: netEnergy + feeCost,
      vsActive: null,
      incompleteDays: incomplete,
      active: id === cfg.activeId,
    };
  }

  function compare(subscription, packDays, periodId, dayCount) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(subscription);
    const ids = enabledProfileIds(cfg);
    const dateList = (packDays || [])
      .map(function (d) {
        return d && d.date;
      })
      .filter(function (value, index, all) {
        return value && all.indexOf(value) === index;
      });
    const rows = ids.map(function (id) {
      return buildRow(cfg, id, packDays, dateList, periodId, dayCount);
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
