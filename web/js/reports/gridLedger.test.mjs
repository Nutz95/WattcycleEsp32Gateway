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
    "gridLedger.js",
    "plugEnergy.js",
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(here, file), "utf8");
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  sandbox.WattcyclePlugFeeds = {
    feedOf: function (id) {
      return id === "stream1" ? "streamAc" : "grid";
    },
    fingerprint: function () {
      return "test-feed";
    },
  };
  return sandbox;
}

function pricing(sandbox) {
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  return sandbox.WattcycleTariffPricingResolve.costingConfig(cfg);
}

test("SM import bills only positive grid power", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const smartPoints = [
    { t: Date.parse("2026-11-13T10:00:00Z"), p: 1000 },
    { t: Date.parse("2026-11-13T11:00:00Z"), p: -500 },
  ];
  const buckets = sandbox.WattcycleReportsGridLedger.costGridImportDay(config, smartPoints);
  assert.ok(buckets.totalWh > 900 && buckets.totalWh < 1100);
  assert.ok(buckets.totalCost > 0);
});

test("Stream injection creates negative credit cost", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const streamPoints = [
    { t: Date.parse("2026-11-13T10:00:00Z"), grid: -800, load: 200, batt: -600 },
    { t: Date.parse("2026-11-13T11:00:00Z"), grid: -800, load: 200, batt: -600 },
  ];
  const credit = sandbox.WattcycleReportsGridLedger.costStreamInjectCreditDay(
    config,
    streamPoints
  );
  assert.ok(credit.totalWh > 700);
  assert.ok(credit.totalCost < 0);
});

test("pass-through share rises when UPS imports while loaded", () => {
  const sandbox = loadSandbox();
  const points = [
    { t: Date.parse("2026-11-13T10:00:00Z"), grid: 500, load: 500, batt: 0 },
    { t: Date.parse("2026-11-13T11:00:00Z"), grid: 500, load: 500, batt: 0 },
  ];
  const shares = sandbox.WattcycleReportsGridLedger.streamCoverageShares(points);
  assert.ok(shares.passShare > 0.9);
  assert.ok(shares.selfShare < 0.1);
});

test("stream plug billable uses pass-through share not all-HC", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const plugDay = {
    date: "2026-11-13",
    plugs: [
      {
        id: "stream1",
        wh: 1000,
        points: [
          { t: Date.parse("2026-11-13T10:00:00Z"), p: 1000 },
          { t: Date.parse("2026-11-13T11:00:00Z"), p: 1000 },
        ],
      },
    ],
  };
  const streamPoints = [
    { t: Date.parse("2026-11-13T10:00:00Z"), grid: 1000, load: 1000, batt: 0 },
    { t: Date.parse("2026-11-13T11:00:00Z"), grid: 1000, load: 1000, batt: 0 },
  ];
  const split = sandbox.WattcycleReportsGridLedger.costPlugDay(
    config,
    plugDay,
    "2026-11-01",
    streamPoints
  );
  assert.ok(split.streamPassthrough.totalWh > 900);
  assert.equal(split.gridPlugs.totalWh, 0);
  assert.equal(split.streamSelfWh, 0);
});

test("self-covered UPS load is not billable pass-through", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const plugDay = {
    date: "2026-11-13",
    plugs: [
      {
        id: "stream1",
        wh: 1000,
        points: [
          { t: Date.parse("2026-11-13T10:00:00Z"), p: 1000 },
          { t: Date.parse("2026-11-13T11:00:00Z"), p: 1000 },
        ],
      },
    ],
  };
  const streamPoints = [
    { t: Date.parse("2026-11-13T10:00:00Z"), grid: 0, load: 1000, batt: -1000 },
    { t: Date.parse("2026-11-13T11:00:00Z"), grid: 0, load: 1000, batt: -1000 },
  ];
  const split = sandbox.WattcycleReportsGridLedger.costPlugDay(
    config,
    plugDay,
    "2026-11-01",
    streamPoints
  );
  assert.ok(split.streamSelfWh > 900);
  assert.ok(split.streamPassthrough.totalWh < 100);
});

test("grid vs stream feed split into ledger buckets", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const plugDay = {
    date: "2026-11-13",
    plugs: [
      {
        id: "grid1",
        wh: 500,
        points: [
          { t: Date.parse("2026-11-13T10:00:00Z"), p: 500 },
          { t: Date.parse("2026-11-13T11:00:00Z"), p: 500 },
        ],
      },
      {
        id: "stream1",
        wh: 500,
        points: [
          { t: Date.parse("2026-11-13T10:00:00Z"), p: 500 },
          { t: Date.parse("2026-11-13T11:00:00Z"), p: 500 },
        ],
      },
    ],
  };
  const streamPoints = [
    { t: Date.parse("2026-11-13T10:00:00Z"), grid: 500, load: 500, batt: 0 },
    { t: Date.parse("2026-11-13T11:00:00Z"), grid: 500, load: 500, batt: 0 },
  ];
  const ledger = sandbox.WattcycleReportsGridLedger.buildDayLedger(
    config,
    { date: "2026-11-13", smartPoints: [], streamPoints: streamPoints },
    plugDay,
    "2026-11-01"
  );
  assert.ok(ledger.gridPlugs.totalWh > 400);
  assert.ok(ledger.streamPassthrough.totalWh > 400);
});

test("costSmBillPeriod merges import and inject credit across days", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const bill = sandbox.WattcycleReportsGridLedger.costSmBillPeriod(config, [
    {
      date: "2026-11-13",
      smartPoints: [
        { t: Date.parse("2026-11-13T10:00:00Z"), p: 1000 },
        { t: Date.parse("2026-11-13T11:00:00Z"), p: 1000 },
      ],
      streamPoints: [
        { t: Date.parse("2026-11-13T10:00:00Z"), grid: -500, load: 0, batt: -500 },
        { t: Date.parse("2026-11-13T11:00:00Z"), grid: -500, load: 0, batt: -500 },
      ],
    },
  ]);
  assert.ok(bill.billCost > 0);
  assert.ok(bill.creditCost < 0);
});
