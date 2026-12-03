import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function loadSandbox() {
  const sandbox = { window: {}, console, Intl };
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
    "reportsCostMemo.js",
    "subscriptionFeeProrata.js",
    "subscriptionCompareRows.js",
    "subscriptionCompareTable.js",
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

test("fee prorata month and day", () => {
  const { WattcycleSubscriptionFeeProrata } = loadSandbox();
  assert.equal(WattcycleSubscriptionFeeProrata.feeForPeriod(30, "month", 31), 30);
  assert.ok(
    Math.abs(WattcycleSubscriptionFeeProrata.feeForPeriod(30.4375, "day", 1) - 1) < 0.0001
  );
});

test("compare marks unavailable when catalog missing", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.activeId = "trv_base";
  cfg.enabled.trv_base = true;
  const result = sandbox.WattcycleSubscriptionCompareRows.compare(cfg, [], "month", 30);
  const base = result.rows.find(function (r) {
    return r.profileId === "trv_base";
  });
  assert.equal(base.unavailable, true);
});

test("compare uses SM import as energy bill", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.activeId = "manual_hphc";
  cfg.includeSubscriptionFee = true;
  cfg.catalogMeta = {
    fetchedAt: "2026-11-13T10:00:00Z",
    providerId: "hub",
    powerKva: 9,
    stale: false,
  };
  cfg.profiles.trv_base.rate = 0.2;
  cfg.profiles.trv_base.feePerMonth = 19.88;
  const packDay = {
    date: "2026-11-13",
    hasSmartMeter: true,
    smartPoints: [
      { t: Date.parse("2026-11-13T10:00:00Z"), p: 1000 },
      { t: Date.parse("2026-11-13T11:00:00Z"), p: 1000 },
    ],
    streamPoints: [],
    ecoPoints: [],
  };
  const result = sandbox.WattcycleSubscriptionCompareRows.compare(
    cfg,
    [packDay],
    "month",
    30
  );
  const manual = result.rows.find(function (r) {
    return r.profileId === "manual_hphc";
  });
  const base = result.rows.find(function (r) {
    return r.profileId === "trv_base";
  });
  assert.equal(manual.unavailable, false);
  assert.equal(base.unavailable, false);
  assert.ok(manual.energyCost > 0);
  assert.ok(base.feeCost > 0);
  assert.equal(manual.feeCost, 0);
  assert.ok(Number.isFinite(base.vsActive));
});
