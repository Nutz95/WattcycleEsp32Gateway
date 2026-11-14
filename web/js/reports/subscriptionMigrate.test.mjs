import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function loadReportsSandbox() {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  const files = [
    "subscriptionIds.js",
    "hcPresets.js",
    "tariffTimezones.js",
    "tariffProviderDefaults.js",
    "subscriptionMigrate.js",
    "tariffPricingResult.js",
    "tariffPricingResolve.js",
    "tariffValidateWindows.js",
    "tariffValidateProviders.js",
    "tariffValidate.js",
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(here, file), "utf8");
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  return sandbox;
}

test("migrate upgrades legacy windows config", () => {
  const { WattcycleSubscriptionMigrate } = loadReportsSandbox();
  const legacy = {
    currency: "eur",
    windows: [
      {
        id: "default",
        from: "01-01",
        to: "12-31",
        bands: [
          { name: "HP", euroPerKwh: 0.21, intervals: [{ start: "07:30", end: "23:30" }] },
          { name: "HC", euroPerKwh: 0.13, intervals: [{ start: "23:30", end: "07:30" }] },
        ],
      },
    ],
  };
  const next = WattcycleSubscriptionMigrate.migrate(legacy);
  assert.equal(next.activeId, "manual_hphc");
  assert.equal(next.hcPresetId, "custom");
  assert.equal(next.profiles.manual_hphc.windows[0].bands[1].intervals[0].start, "23:30");
  assert.equal(next.timezone, "Europe/Paris");
  assert.equal(next.enabled.trv_tempo, true);
});

test("validate accepts default subscription config", () => {
  const sandbox = loadReportsSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  const clean = sandbox.WattcycleTariffValidate.validateConfig(cfg);
  assert.equal(clean.activeId, "manual_hphc");
  assert.equal(clean.providers.length, 3);
});

test("validate rejects when every subscription type is disabled", () => {
  const sandbox = loadReportsSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.enabled.manual_hphc = false;
  cfg.enabled.trv_base = false;
  cfg.enabled.trv_hphc = false;
  cfg.enabled.trv_tempo = false;
  cfg.activeId = "manual_hphc";
  assert.throws(() => sandbox.WattcycleTariffValidate.validateConfig(cfg), /au moins un/);
});

test("hc preset 2330 rewrites manual windows", () => {
  const sandbox = loadReportsSandbox();
  const windows = sandbox.WattcycleHcPresets.applyPresetToManualWindows(
    sandbox.WattcycleSubscriptionMigrate.defaultManualWindows(),
    "2330-0730",
    0.2,
    0.12
  );
  assert.equal(windows[0].bands[0].intervals[0].start, "07:30");
  assert.equal(windows[0].bands[1].intervals[0].start, "23:30");
});

test("pricing resolve is manual for default active profile", () => {
  const sandbox = loadReportsSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  const view = sandbox.WattcycleTariffPricingResolve.costingConfig(cfg);
  assert.equal(view.meta.mode, "manual");
  assert.equal(view.currency, "EUR");
  assert.equal(view.windows[0].bands[0].name, "HP");
});

test("pricing resolve blocks TRV active without catalog sync", () => {
  const sandbox = loadReportsSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  cfg.activeId = "trv_tempo";
  const view = sandbox.WattcycleTariffPricingResolve.resolvePricing(cfg);
  assert.equal(view.mode, "unavailable");
  assert.match(view.reason, /Catalogue non synchronisé/);
});
