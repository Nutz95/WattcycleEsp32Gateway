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
    "costing.js",
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(here, file), "utf8");
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  return sandbox;
}

test("tempo day rolls at 06:00 Paris", () => {
  const { WattcycleTariffPriceAt } = loadSandbox();
  // 2026-11-13 05:30 Paris = still previous Tempo day
  const before = Date.parse("2026-11-13T04:30:00Z");
  const after = Date.parse("2026-11-13T05:30:00Z");
  assert.equal(WattcycleTariffPriceAt.tempoDateKey(before, "Europe/Paris"), "2026-11-12");
  assert.equal(WattcycleTariffPriceAt.tempoDateKey(after, "Europe/Paris"), "2026-11-13");
});

test("priceAt tempo uses calendar color and HC window", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.catalogMeta = {
    fetchedAt: "2026-11-13T10:00:00Z",
    providerId: "test",
    powerKva: 9,
    stale: false,
  };
  cfg.profiles.trv_tempo.ratesByColor = {
    blue: { hp: 0.1654, hc: 0.1356 },
    white: { hp: 0.1921, hc: 0.1536 },
    red: { hp: 0.7295, hc: 0.1615 },
  };
  cfg.tempoCalendar = {
    byDate: { "2026-11-13": "red" },
    today: "red",
    tomorrow: null,
    remaining: null,
    fetchedAt: "2026-11-13T10:00:00Z",
    source: "test",
  };
  const noon = Date.parse("2026-11-13T11:00:00Z"); // 12:00 Paris winter
  const priced = sandbox.WattcycleTariffPriceAt.priceAt("trv_tempo", cfg, noon);
  assert.equal(priced.incomplete, false);
  assert.equal(priced.band, "HP");
  assert.equal(priced.color, "red");
  assert.equal(priced.euroPerKwh, 0.7295);
});

test("pricing resolve unlocks catalog base after sync", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.activeId = "trv_base";
  cfg.catalogMeta = {
    fetchedAt: "2026-11-13T10:00:00Z",
    providerId: "hub",
    effectiveFrom: "2026-08-01",
    minEffectiveFrom: "2026-08-01",
    stale: false,
    powerKva: 9,
  };
  cfg.profiles.trv_base.rate = 0.2001;
  const view = sandbox.WattcycleTariffPricingResolve.resolvePricing(cfg);
  assert.equal(view.mode, "catalog");
  assert.equal(view.windows[0].bands[0].euroPerKwh, 0.2001);
});

test("pricing resolve blocks stale catalog", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.activeId = "trv_base";
  cfg.catalogMeta = {
    fetchedAt: "2026-11-13T10:00:00Z",
    providerId: "open_dpe",
    effectiveFrom: "2025-02-01",
    minEffectiveFrom: "2026-08-01",
    stale: true,
    powerKva: 9,
  };
  cfg.profiles.trv_base.rate = 0.2016;
  const view = sandbox.WattcycleTariffPricingResolve.resolvePricing(cfg);
  assert.equal(view.mode, "unavailable");
  assert.match(view.reason, /périmé/i);
});

test("pricing resolve blocks powerKva mismatch", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.activeId = "trv_base";
  cfg.powerKva = 6;
  cfg.catalogMeta = {
    fetchedAt: "2026-11-13T10:00:00Z",
    providerId: "hub",
    effectiveFrom: "2026-08-01",
    minEffectiveFrom: "2026-08-01",
    stale: false,
    powerKva: 9,
  };
  cfg.profiles.trv_base.rate = 0.1985;
  cfg.profiles.trv_base.feePerMonth = 19.88;
  const view = sandbox.WattcycleTariffPricingResolve.resolvePricing(cfg);
  assert.equal(view.mode, "unavailable");
  assert.match(view.reason, /6 kVA/);
});
