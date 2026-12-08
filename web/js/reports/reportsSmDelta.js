(function (global) {
  function emptySplit() {
    return { HP: 0, HC: 0, other: 0 };
  }

  function addSplit(into, from) {
    into.HP += from.HP || 0;
    into.HC += from.HC || 0;
    into.other += from.other || 0;
  }

  function dayDelta(smSplit, plugsSplit, rates) {
    const smHp = smSplit.HP || 0;
    const smHc = smSplit.HC || 0;
    const plugsHp = plugsSplit.HP || 0;
    const plugsHc = plugsSplit.HC || 0;
    const hcResidual = Math.max(0, smHc - plugsHc);
    const hpSurplus = Math.max(0, plugsHp - smHp);
    const hp = Number(rates && rates.hp);
    const hc = Number(rates && rates.hc);
    const shiftSavings =
      Number.isFinite(hp) && Number.isFinite(hc)
        ? (hpSurplus / 1000) * (hp - hc)
        : NaN;
    return {
      smHp: smHp,
      smHc: smHc,
      plugsHp: plugsHp,
      plugsHc: plugsHc,
      hcResidual: hcResidual,
      hpSurplus: hpSurplus,
      shiftSavings: shiftSavings,
    };
  }

  /// One ledger pass + one export pass per day (no re-cost in chart builders).
  function daySmReport(packDay, plugDay, config, streamSinceYmd, rates) {
    const ledgerApi = global.WattcycleReportsGridLedger;
    const dayLedger = ledgerApi.buildDayLedger(
      config,
      packDay || null,
      plugDay || null,
      streamSinceYmd
    );
    const toHpHc = global.WattcycleReportsEcoBarCategories.bucketsToHpHc;
    const smSplit = toHpHc(dayLedger.gridImport);
    const plugsSplit = toHpHc(ledgerApi.billablePlugBuckets(dayLedger));
    const exportBuckets = global.WattcycleReportsSmBands.smExportBuckets(
      config,
      packDay
    );
    const d = dayDelta(smSplit, plugsSplit, rates);
    d.date = packDay && packDay.date;
    d.exportWh = exportBuckets.totalWh || 0;
    d.exportOppCost = exportBuckets.totalCost || 0;
    d.smOther = smSplit.other || 0;
    d.importValues = {
      HP: smSplit.HP || 0,
      HC: smSplit.HC || 0,
      other: smSplit.other || 0,
    };
    return d;
  }

  function periodDelta(packDays, plugDays, config, streamSinceYmd) {
    const byDate = {};
    (plugDays || []).forEach(function (day) {
      if (day && day.date) byDate[day.date] = day;
    });
    const rates = global.WattcycleReportsCosting.findNamedRates(config);
    const smTot = emptySplit();
    const plugsTot = emptySplit();
    let exportWh = 0;
    let exportCost = 0;
    const deltaDays = [];
    (packDays || []).forEach(function (packDay) {
      if (!packDay || !packDay.date) return;
      const d = daySmReport(
        packDay,
        byDate[packDay.date] || null,
        config,
        streamSinceYmd,
        rates
      );
      addSplit(smTot, d.importValues);
      addSplit(plugsTot, {
        HP: d.plugsHp,
        HC: d.plugsHc,
        other: 0,
      });
      exportWh += d.exportWh || 0;
      exportCost += d.exportOppCost || 0;
      deltaDays.push(d);
    });
    const totals = dayDelta(smTot, plugsTot, rates);
    totals.exportWh = exportWh;
    totals.exportOppCost = exportCost;
    totals.days = deltaDays;
    totals.smImportWh = (smTot.HP || 0) + (smTot.HC || 0) + (smTot.other || 0);
    return totals;
  }

  function buildImportCategories(deltaDays, periodId) {
    return global.WattcycleReportsChartAxis.categoryBars(
      deltaDays,
      periodId,
      function (day) {
        if (!day) return { HP: 0, HC: 0, other: 0 };
        return day.importValues || { HP: 0, HC: 0, other: 0 };
      }
    );
  }

  function buildExportCategories(deltaDays, periodId) {
    return global.WattcycleReportsChartAxis.categoryBars(
      deltaDays,
      periodId,
      function (day) {
        if (!day) return { Export: 0 };
        return { Export: day.exportWh || 0 };
      }
    );
  }

  function buildDeltaCategories(deltaDays, periodId) {
    return global.WattcycleReportsChartAxis.categoryBars(
      deltaDays,
      periodId,
      function (day) {
        if (!day) return { "HC residual": 0, "HP surplus": 0 };
        return {
          "HC residual": day.hcResidual || 0,
          "HP surplus": day.hpSurplus || 0,
        };
      }
    );
  }

  global.WattcycleReportsSmDelta = {
    dayDelta: dayDelta,
    daySmReport: daySmReport,
    periodDelta: periodDelta,
    buildImportCategories: buildImportCategories,
    buildExportCategories: buildExportCategories,
    buildDeltaCategories: buildDeltaCategories,
  };
})(window);
