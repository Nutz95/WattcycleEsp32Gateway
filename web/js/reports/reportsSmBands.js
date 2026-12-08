(function (global) {
  function hpHcFromBuckets(buckets) {
    return global.WattcycleReportsEcoBarCategories.bucketsToHpHc(buckets);
  }

  function smImportBuckets(config, packDay) {
    return global.WattcycleReportsGridLedger.costGridImportDay(
      config,
      (packDay && packDay.smartPoints) || []
    );
  }

  /// Export SM (p < 0) priced at band rate = opportunity cost (not a bill credit).
  /// No export Wh counter on the bridge — power×Δt only (unlike import today-active).
  function smExportBuckets(config, packDay) {
    const costing = global.WattcycleReportsCosting;
    const buckets = costing.emptyBuckets();
    costing.applyIntegrated(
      buckets,
      "sm_export",
      costing.integratePowerByBand(
        config,
        (packDay && packDay.smartPoints) || [],
        "p",
        "export"
      ),
      false
    );
    return buckets;
  }

  function smImportHpHc(config, packDay) {
    return hpHcFromBuckets(smImportBuckets(config, packDay));
  }

  function daySignedPoints(packDay) {
    return ((packDay && packDay.smartPoints) || [])
      .filter(function (row) {
        return typeof row.t === "number" && Number.isFinite(row.p);
      })
      .map(function (row) {
        return { t: row.t, v: row.p };
      });
  }

  global.WattcycleReportsSmBands = {
    smImportBuckets: smImportBuckets,
    smExportBuckets: smExportBuckets,
    smImportHpHc: smImportHpHc,
    daySignedPoints: daySignedPoints,
  };
})(window);
