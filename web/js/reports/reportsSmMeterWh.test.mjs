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

test("importWhFromCounter sums positive steps and skips resets", () => {
  const sandbox = loadSandbox();
  const wh = sandbox.WattcycleReportsSmMeterWh.importWhFromCounter([
    { t: 1, p: 10, wh: 100 },
    { t: 2, p: 10, wh: 250 },
    { t: 3, p: 10, wh: 40 },
    { t: 4, p: 10, wh: 90 },
  ]);
  assert.equal(wh, 200);
});

test("SM import scales inflated power integration down to Wh counter", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  const config = sandbox.WattcycleTariffPricingResolve.costingConfig(cfg);
  const t0 = Date.parse("2026-12-06T10:00:00Z");
  const smartPoints = [
    { t: t0, p: 2000, wh: 100 },
    { t: t0 + 3600000, p: 10, wh: 280 },
  ];
  const powerOnly = sandbox.WattcycleReportsCosting.integratePowerByBand(
    config,
    smartPoints,
    "p",
    "import"
  );
  assert.ok(powerOnly.total > 1500);
  const buckets = sandbox.WattcycleReportsGridLedger.costGridImportDay(config, smartPoints);
  assert.ok(buckets.totalWh > 170 && buckets.totalWh < 190);
});

test("hcIntervalsOf honors 23-07 preset", () => {
  const sandbox = loadSandbox();
  const preset = sandbox.WattcycleHcPresets.findPreset("23-07");
  const iv = sandbox.WattcycleHcPresets.hcIntervalsOf(preset);
  assert.equal(iv[0].start, "23:00");
  assert.equal(iv[0].end, "07:00");
});
