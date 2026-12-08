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
    "reportsSmMeterWh.js",
    "gridLedger.js",
    "plugEnergy.js",
    "reportsChartAxis.js",
    "reportsEcoBarCategories.js",
    "reportsSmBands.js",
    "reportsSmDelta.js",
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(here, file), "utf8");
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  sandbox.WattcyclePlugFeeds = {
    feedOf: function () {
      return "grid";
    },
    fingerprint: function () {
      return "grid";
    },
  };
  return sandbox;
}

function pricing(sandbox) {
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  return sandbox.WattcycleTariffPricingResolve.costingConfig(cfg);
}

test("HC residual when SM HC exceeds plugs HC", () => {
  const sandbox = loadSandbox();
  const d = sandbox.WattcycleReportsSmDelta.dayDelta(
    { HP: 100, HC: 800, other: 0 },
    { HP: 100, HC: 200, other: 0 },
    { hp: 0.2, hc: 0.1 }
  );
  assert.equal(d.hcResidual, 600);
  assert.equal(d.hpSurplus, 0);
});

test("HP surplus yields shift savings at HP-HC spread", () => {
  const sandbox = loadSandbox();
  const d = sandbox.WattcycleReportsSmDelta.dayDelta(
    { HP: 100, HC: 500, other: 0 },
    { HP: 400, HC: 500, other: 0 },
    { hp: 0.25, hc: 0.1 }
  );
  assert.equal(d.hpSurplus, 300);
  assert.ok(Math.abs(d.shiftSavings - 0.045) < 1e-9);
});

test("SM export opportunity cost is positive Wh with band rate", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const buckets = sandbox.WattcycleReportsSmBands.smExportBuckets(config, {
    date: "2026-12-03",
    smartPoints: [
      { t: Date.parse("2026-12-03T10:00:00Z"), p: -1000 },
      { t: Date.parse("2026-12-03T11:00:00Z"), p: -1000 },
    ],
  });
  assert.ok(buckets.totalWh > 900);
  assert.ok(buckets.totalCost > 0);
});

test("SM import ignores negative power", () => {
  const sandbox = loadSandbox();
  const config = pricing(sandbox);
  const split = sandbox.WattcycleReportsSmBands.smImportHpHc(config, {
    date: "2026-12-03",
    smartPoints: [
      { t: Date.parse("2026-12-03T10:00:00Z"), p: 500 },
      { t: Date.parse("2026-12-03T11:00:00Z"), p: -200 },
    ],
  });
  assert.ok(split.HP + split.HC + split.other > 400);
  assert.ok(split.HP + split.HC + split.other < 600);
});
