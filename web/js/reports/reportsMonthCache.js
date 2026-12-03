(function (global) {
  const DB_NAME = "wattcycle-reports-months";
  const DB_VERSION = 1;
  const STORE = "months";

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("indexedDB_unavailable"));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "key" });
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error("idb_open_failed"));
      };
    });
  }

  function monthOf(ymd) {
    return String(ymd || "").slice(0, 7);
  }

  function feedFingerprint() {
    if (global.WattcyclePlugFeeds && global.WattcyclePlugFeeds.fingerprint) {
      return global.WattcyclePlugFeeds.fingerprint();
    }
    return "";
  }

  /// v3: SM ledger + Stream pass-through (invalidates pre-ledger all-HC months).
  function recordKey(yyyymm, tariffFp, feedFp) {
    return "v3|" + yyyymm + "|" + tariffFp + "|" + (feedFp || "");
  }

  /// Complete UTC months are immutable for Reports; only the current month stays live.
  function isCompleteMonth(yyyymm, todayYmd) {
    const todayMonth = monthOf(todayYmd);
    return !!(yyyymm && todayMonth && yyyymm < todayMonth);
  }

  async function getMonth(yyyymm, tariffFp, feedFp) {
    try {
      const db = await openDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(recordKey(yyyymm, tariffFp, feedFp));
        req.onsuccess = function () {
          resolve(req.result || null);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    } catch (error) {
      return null;
    }
  }

  async function putMonth(record) {
    try {
      const db = await openDb();
      await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE, "readwrite");
        const req = tx.objectStore(STORE).put(record);
        req.onsuccess = function () {
          resolve();
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
    } catch (error) {
      // Cache is best-effort.
    }
  }

  function groupDaysByMonth(days) {
    const byMonth = {};
    (days || []).forEach(function (day, index) {
      if (!day || !day.date) return;
      const key = monthOf(day.date);
      if (!byMonth[key]) {
        byMonth[key] = [];
      }
      byMonth[key].push({ day: day, index: index });
    });
    return byMonth;
  }

  function yieldUi() {
    return new Promise(function (resolve) {
      global.setTimeout(resolve, 0);
    });
  }

  function buildMonthRecord(
    yyyymm,
    tariffFp,
    feedFp,
    packDays,
    plugDays,
    pricingConfig,
    streamSinceYmd
  ) {
    const costing = global.WattcycleReportsCosting;
    const memo = global.WattcycleReportsCostMemo;
    const ledgerApi = global.WattcycleReportsGridLedger;
    const flowCost = costing.emptyBuckets();
    const ecoCost = costing.emptyBuckets();
    const ecoBands = { HP: 0, HC: 0, other: 0 };
    packDays.forEach(function (day) {
      if (!day) return;
      costing.mergeBuckets(flowCost, memo.costPackDay(pricingConfig, day, tariffFp));
      const eco = memo.costEcoDay(pricingConfig, day, tariffFp);
      costing.mergeBuckets(ecoCost, eco);
      const split = global.WattcycleReportsEcoBarCategories.bucketsToHpHc(eco);
      ecoBands.HP += split.HP || 0;
      ecoBands.HC += split.HC || 0;
      ecoBands.other += split.other || 0;
    });
    const ledger = ledgerApi.buildPeriodLedger(
      pricingConfig,
      packDays,
      plugDays,
      streamSinceYmd
    );
    return {
      key: recordKey(yyyymm, tariffFp, feedFp),
      yyyymm: yyyymm,
      tariffFp: tariffFp,
      feedFp: feedFp || "",
      streamSinceYmd: streamSinceYmd || null,
      savedAt: Date.now(),
      flowCost: flowCost,
      ecoCost: ecoCost,
      plugCost: ledgerApi.billablePlugBuckets(ledger),
      ledger: ledger,
      ecoBands: ecoBands,
    };
  }

  async function resolveMonthRecord(ctx, yyyymm) {
    const monthPack = (ctx.packByMonth[yyyymm] || []).map(function (row) {
      return row.day;
    });
    const monthPlug = (ctx.plugByMonth[yyyymm] || []).map(function (row) {
      return row.day;
    });
    let record = null;
    if (isCompleteMonth(yyyymm, ctx.today)) {
      record = await getMonth(yyyymm, ctx.tariffFp, ctx.feedFp);
      if (
        record &&
        (!record.ledger ||
          (record.streamSinceYmd || null) !== (ctx.streamSinceYmd || null) ||
          (record.feedFp || "") !== (ctx.feedFp || ""))
      ) {
        record = null;
      }
    }
    if (!record) {
      record = buildMonthRecord(
        yyyymm,
        ctx.tariffFp,
        ctx.feedFp,
        monthPack,
        monthPlug,
        ctx.pricingConfig,
        ctx.streamSinceYmd
      );
      if (isCompleteMonth(yyyymm, ctx.today)) {
        await putMonth(record);
      }
    }
    return record;
  }

  function uniqueMonths(packByMonth, plugByMonth) {
    return Object.keys(packByMonth)
      .concat(Object.keys(plugByMonth))
      .filter(function (value, index, all) {
        return all.indexOf(value) === index;
      })
      .sort();
  }

  function mergeMonthIntoTotals(totals, record) {
    global.WattcycleReportsCosting.mergeBuckets(totals.flowCost, record.flowCost);
    global.WattcycleReportsCosting.mergeBuckets(totals.ecoCost, record.ecoCost);
    global.WattcycleReportsCosting.mergeBuckets(totals.plugCost, record.plugCost);
    if (totals.ledger && record.ledger) {
      global.WattcycleReportsGridLedger.mergeLedger(totals.ledger, record.ledger);
    }
    totals.ecoMonthBars.push({
      label: record.yyyymm.slice(5, 7),
      values: record.ecoBands || { HP: 0, HC: 0, other: 0 },
    });
  }

  async function costPeriod(packDays, plugDays, pricingConfig, blocked, periodId) {
    if (blocked || periodId !== "year" || !global.WattcycleReportsCostMemo) {
      return global.WattcycleReportsPeriodLoad.applyCosts(
        packDays,
        plugDays,
        pricingConfig,
        blocked
      );
    }
    const streamSinceYmd =
      global.WattcycleReportsStreamFeedSince.earliestSmartMeterDay(packDays);
    const packByMonth = groupDaysByMonth(packDays);
    const plugByMonth = groupDaysByMonth(plugDays);
    const months = uniqueMonths(packByMonth, plugByMonth);
    const totals = {
      flowCost: global.WattcycleReportsCosting.emptyBuckets(),
      ecoCost: global.WattcycleReportsCosting.emptyBuckets(),
      plugCost: global.WattcycleReportsCosting.emptyBuckets(),
      ledger: global.WattcycleReportsGridLedger.emptyLedger(),
      ecoMonthBars: [],
    };
    const ctx = {
      packByMonth: packByMonth,
      plugByMonth: plugByMonth,
      tariffFp: global.WattcycleReportsCostMemo.fingerprint(pricingConfig),
      feedFp: feedFingerprint(),
      today: global.WattcycleHistoryDayCache.utcToday(),
      streamSinceYmd: streamSinceYmd,
      pricingConfig: pricingConfig,
    };
    for (let m = 0; m < months.length; m += 1) {
      mergeMonthIntoTotals(totals, await resolveMonthRecord(ctx, months[m]));
      await yieldUi();
    }
    return {
      flowCost: totals.flowCost,
      ecoCost: totals.ecoCost,
      plugCost: totals.plugCost,
      ledger: totals.ledger,
      streamSinceYmd: streamSinceYmd,
      ecoMonthBars: totals.ecoMonthBars,
    };
  }

  global.WattcycleReportsMonthCache = {
    monthOf: monthOf,
    isCompleteMonth: isCompleteMonth,
    recordKey: recordKey,
    costPeriod: costPeriod,
  };
})(window);
