(function (global) {
  function api() {
    return global.WattcycleReportsCosting;
  }

  function emptyLedger() {
    return {
      gridImport: api().emptyBuckets(),
      gridPlugs: api().emptyBuckets(),
      streamPassthrough: api().emptyBuckets(),
      streamSelfWh: 0,
      streamInjectCredit: api().emptyBuckets(),
      billCost: 0,
      creditCost: 0,
    };
  }

  function finalizeTotals(ledger) {
    ledger.billCost = ledger.gridImport.totalCost;
    ledger.creditCost = ledger.streamInjectCredit.totalCost;
    return ledger;
  }

  /// UPS coverage shares from Stream series (pass-through vs battery/self).
  function streamCoverageShares(streamPoints) {
    let passWh = 0;
    let selfWh = 0;
    for (let i = 1; i < (streamPoints || []).length; i += 1) {
      const prev = streamPoints[i - 1];
      const cur = streamPoints[i];
      const dtH = (cur.t - prev.t) / 3600000;
      if (dtH <= 0 || dtH > 1) continue;
      const upsImportW = Math.max(0, Number(prev.ups) || 0);
      const upsAcOutW = Math.max(0, Number(prev.load) || 0);
      const passThroughW = Math.min(upsImportW, upsAcOutW);
      const selfW = Math.max(0, upsAcOutW - passThroughW);
      passWh += passThroughW * dtH;
      selfWh += selfW * dtH;
    }
    const total = passWh + selfWh;
    if (!(total > 0)) {
      return { passShare: 0, selfShare: 1, passWh: 0, selfWh: 0, total: 0 };
    }
    return {
      passShare: passWh / total,
      selfShare: selfWh / total,
      passWh: passWh,
      selfWh: selfWh,
      total: total,
    };
  }

  function costGridImportDay(config, smartPoints) {
    const points = smartPoints || [];
    const buckets = api().emptyBuckets();
    // Prefer today-active Wh counter: power×Δt inflates across sparse SM samples.
    const meterWh = global.WattcycleReportsSmMeterWh
      ? global.WattcycleReportsSmMeterWh.importWhFromCounter(points)
      : NaN;
    api().applyAllocation(
      buckets,
      "grid_import",
      api().allocateMeterWh(config, points, "p", meterWh),
      false
    );
    return buckets;
  }

  function costStreamInjectCreditDay(config, streamPoints) {
    const buckets = api().emptyBuckets();
    api().applyIntegrated(
      buckets,
      "stream_inject",
      api().integratePowerByBand(config, streamPoints || [], "ups", "export"),
      true
    );
    return buckets;
  }

  /// SM import bill + Stream inject credit only (Comparatif path).
  function costSmBillPeriod(config, packDays) {
    const gridImport = api().emptyBuckets();
    const streamInjectCredit = api().emptyBuckets();
    (packDays || []).forEach(function (packDay) {
      if (!packDay) return;
      api().mergeBuckets(
        gridImport,
        costGridImportDay(config, packDay.smartPoints || [])
      );
      api().mergeBuckets(
        streamInjectCredit,
        costStreamInjectCreditDay(config, packDay.streamPoints || [])
      );
    });
    return {
      billCost: gridImport.totalCost,
      creditCost: streamInjectCredit.totalCost,
      gridImport: gridImport,
      streamInjectCredit: streamInjectCredit,
    };
  }

  function plugMeterWh(plug) {
    return typeof plug.wh === "number"
      ? plug.wh
      : global.WattcycleReportsPlugEnergy.plugDayWh(plug);
  }

  function isStreamPlug(plugId, dateYmd, streamSinceYmd) {
    return global.WattcycleReportsStreamFeedSince.isStreamFeedOnDay(
      plugId,
      dateYmd,
      streamSinceYmd
    );
  }

  /// Returns gridPlugs / streamPassthrough / streamSelfWh (no second classify pass).
  function costPlugDay(config, plugDay, streamSinceYmd, streamPoints) {
    const gridPlugs = api().emptyBuckets();
    const streamPassthrough = api().emptyBuckets();
    let streamSelfWh = 0;
    if (!plugDay || !plugDay.plugs) {
      return {
        gridPlugs: gridPlugs,
        streamPassthrough: streamPassthrough,
        streamSelfWh: 0,
      };
    }
    const shares = streamCoverageShares(streamPoints || []);
    plugDay.plugs.forEach(function (plug) {
      const key = "plug:" + plug.id;
      const meterWh = plugMeterWh(plug);
      const useStream = isStreamPlug(plug.id, plugDay.date, streamSinceYmd);
      if (!useStream) {
        api().applyAllocation(
          gridPlugs,
          key,
          api().allocateMeterWh(config, plug.points || [], "p", meterWh),
          false
        );
        return;
      }
      if (shares.total > 0) {
        const passWh = meterWh * shares.passShare;
        const selfWh = meterWh * shares.selfShare;
        streamSelfWh += selfWh;
        api().applyAllocation(
          streamPassthrough,
          key,
          api().allocateMeterWh(config, plug.points || [], "p", passWh),
          false
        );
      } else {
        api().applyAllocation(
          streamPassthrough,
          key,
          api().allocateMeterWh(config, plug.points || [], "p", meterWh),
          false
        );
      }
    });
    return {
      gridPlugs: gridPlugs,
      streamPassthrough: streamPassthrough,
      streamSelfWh: streamSelfWh,
    };
  }

  function buildDayLedger(config, packDay, plugDay, streamSinceYmd) {
    const ledger = emptyLedger();
    if (!config) return ledger;
    const smartPoints = (packDay && packDay.smartPoints) || [];
    const streamPoints = (packDay && packDay.streamPoints) || [];
    api().mergeBuckets(ledger.gridImport, costGridImportDay(config, smartPoints));
    api().mergeBuckets(
      ledger.streamInjectCredit,
      costStreamInjectCreditDay(config, streamPoints)
    );
    const plugSplit = costPlugDay(config, plugDay, streamSinceYmd, streamPoints);
    api().mergeBuckets(ledger.gridPlugs, plugSplit.gridPlugs);
    api().mergeBuckets(ledger.streamPassthrough, plugSplit.streamPassthrough);
    ledger.streamSelfWh = plugSplit.streamSelfWh;
    return finalizeTotals(ledger);
  }

  function mergeLedger(into, from) {
    api().mergeBuckets(into.gridImport, from.gridImport);
    api().mergeBuckets(into.gridPlugs, from.gridPlugs);
    api().mergeBuckets(into.streamPassthrough, from.streamPassthrough);
    api().mergeBuckets(into.streamInjectCredit, from.streamInjectCredit);
    into.streamSelfWh += from.streamSelfWh || 0;
    return finalizeTotals(into);
  }

  function buildPeriodLedger(config, packDays, plugDays, streamSinceYmd) {
    const ledger = emptyLedger();
    const byDate = {};
    (plugDays || []).forEach(function (day) {
      if (day && day.date) byDate[day.date] = day;
    });
    const seen = {};
    (packDays || []).forEach(function (packDay) {
      if (!packDay || !packDay.date) return;
      seen[packDay.date] = true;
      mergeLedger(
        ledger,
        buildDayLedger(config, packDay, byDate[packDay.date] || null, streamSinceYmd)
      );
    });
    (plugDays || []).forEach(function (plugDay) {
      if (!plugDay || !plugDay.date || seen[plugDay.date]) return;
      mergeLedger(ledger, buildDayLedger(config, null, plugDay, streamSinceYmd));
    });
    return ledger;
  }

  function billablePlugBuckets(ledger) {
    const buckets = api().emptyBuckets();
    api().mergeBuckets(buckets, ledger.gridPlugs);
    api().mergeBuckets(buckets, ledger.streamPassthrough);
    return buckets;
  }

  global.WattcycleReportsGridLedger = {
    emptyLedger: emptyLedger,
    streamCoverageShares: streamCoverageShares,
    costGridImportDay: costGridImportDay,
    costStreamInjectCreditDay: costStreamInjectCreditDay,
    costSmBillPeriod: costSmBillPeriod,
    costPlugDay: costPlugDay,
    buildDayLedger: buildDayLedger,
    buildPeriodLedger: buildPeriodLedger,
    mergeLedger: mergeLedger,
    billablePlugBuckets: billablePlugBuckets,
  };
})(window);
