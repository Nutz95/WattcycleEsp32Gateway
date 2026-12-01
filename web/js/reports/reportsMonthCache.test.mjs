import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function loadSandbox() {
  const sandbox = {
    window: {},
    console,
    Intl,
    setTimeout: global.setTimeout.bind(global),
    indexedDB: undefined,
  };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  const files = [
    "subscriptionIds.js",
    "hcPresets.js",
    "tariffTimezones.js",
    "tariffProviderDefaults.js",
    "subscriptionMigrate.js",
    "tariffTimeUtils.js",
    "tariffPricingResult.js",
    "tariffPricingResolve.js",
    "tariffPriceAt.js",
    "streamFeedSince.js",
    "costing.js",
    "reportsCostMemo.js",
    "reportsChartAxis.js",
    "reportsEcoBarCategories.js",
    "reportsPeriodLoad.js",
    "reportsMonthCache.js",
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(here, file), "utf8");
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  sandbox.WattcycleHistoryDayCache = {
    utcToday: function () {
      return "2026-11-25";
    },
  };
  sandbox.WattcyclePlugFeeds = {
    feedOf: function () {
      return "grid";
    },
    fingerprint: function () {
      return "grid-only";
    },
  };
  return sandbox;
}

test("complete-month plug costing invalidates after feed retag", async () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  const pricing = sandbox.WattcycleTariffPricingResolve.costingConfig(cfg);
  const packDays = [
    {
      date: "2026-01-02",
      packPoints: [],
      ecoPoints: [],
      hasSmartMeter: true,
      smartPoints: [{ t: Date.parse("2026-01-02T10:00:00Z"), w: 100 }],
    },
  ];
  const plugDays = [
    {
      date: "2026-01-02",
      plugs: [
        {
          id: "shellyplugmgen3-aabbcc",
          points: [
            { t: Date.parse("2026-01-02T10:00:00Z"), p: 1000 },
            { t: Date.parse("2026-01-02T11:00:00Z"), p: 1000 },
          ],
          wh: 1000,
        },
      ],
    },
  ];
  sandbox.WattcyclePlugFeeds.fingerprint = function () {
    return "feed-grid";
  };
  sandbox.WattcyclePlugFeeds.feedOf = function () {
    return "grid";
  };
  const first = await sandbox.WattcycleReportsMonthCache.costPeriod(
    packDays,
    plugDays,
    pricing,
    null,
    "year"
  );
  sandbox.WattcyclePlugFeeds.fingerprint = function () {
    return "feed-stream";
  };
  sandbox.WattcyclePlugFeeds.feedOf = function () {
    return "streamAc";
  };
  const second = await sandbox.WattcycleReportsMonthCache.costPeriod(
    packDays,
    plugDays,
    pricing,
    null,
    "year"
  );
  assert.ok(first.plugCost.totalWh > 0);
  assert.ok(second.plugCost.totalWh > 0);
  // Stream self-use bills at HC; grid path can differ once feeds retag.
  assert.notEqual(
    JSON.stringify(first.plugCost.byBand),
    JSON.stringify(second.plugCost.byBand)
  );
});

test("complete months are before the current UTC month", () => {
  const { WattcycleReportsMonthCache } = loadSandbox();
  assert.equal(WattcycleReportsMonthCache.isCompleteMonth("2026-10", "2026-11-25"), true);
  assert.equal(WattcycleReportsMonthCache.isCompleteMonth("2026-11", "2026-11-25"), false);
});

test("year costing yields month bars without indexedDB", async () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  const pricing = sandbox.WattcycleTariffPricingResolve.costingConfig(cfg);
  const packDays = [
    {
      date: "2026-01-02",
      packPoints: [],
      ecoPoints: [
        { t: Date.parse("2026-01-02T10:00:00Z"), acIn: 1000 },
        { t: Date.parse("2026-01-02T11:00:00Z"), acIn: 1000 },
      ],
    },
    {
      date: "2026-02-01",
      packPoints: [],
      ecoPoints: [
        { t: Date.parse("2026-02-01T10:00:00Z"), acIn: 500 },
        { t: Date.parse("2026-02-01T11:00:00Z"), acIn: 500 },
      ],
    },
  ];
  const costs = await sandbox.WattcycleReportsMonthCache.costPeriod(
    packDays,
    [],
    pricing,
    null,
    "year"
  );
  assert.ok(Array.isArray(costs.ecoMonthBars));
  assert.equal(costs.ecoMonthBars.length, 2);
  assert.equal(costs.ecoMonthBars[0].label, "01");
  assert.ok(costs.ecoCost.totalWh > 0);
});
