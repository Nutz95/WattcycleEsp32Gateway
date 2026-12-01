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
    "reportsCostMemo.js",
    "reportsChartAxis.js",
    "reportsEcoBarCategories.js",
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(here, file), "utf8");
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  return sandbox;
}

test("month axis uses day number only", () => {
  const { WattcycleReportsChartAxis } = loadSandbox();
  assert.equal(WattcycleReportsChartAxis.chartAxisLabel("2026-11-06", "month"), "6");
  assert.equal(WattcycleReportsChartAxis.chartAxisLabel("2026-11-13", "year"), "11");
});

test("year eco bars group by month", () => {
  const sandbox = loadSandbox();
  const cfg = sandbox.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  const pricing = sandbox.WattcycleTariffPricingResolve.costingConfig(cfg);
  const days = [
    {
      date: "2026-01-02",
      ecoPoints: [
        { t: Date.parse("2026-01-02T10:00:00Z"), acIn: 1000 },
        { t: Date.parse("2026-01-02T11:00:00Z"), acIn: 1000 },
      ],
    },
    {
      date: "2026-01-03",
      ecoPoints: [
        { t: Date.parse("2026-01-03T10:00:00Z"), acIn: 500 },
        { t: Date.parse("2026-01-03T11:00:00Z"), acIn: 500 },
      ],
    },
    {
      date: "2026-02-01",
      ecoPoints: [
        { t: Date.parse("2026-02-01T10:00:00Z"), acIn: 200 },
        { t: Date.parse("2026-02-01T11:00:00Z"), acIn: 200 },
      ],
    },
  ];
  const cats = sandbox.WattcycleReportsEcoBarCategories.buildEcoBarCategories(
    days,
    "year",
    pricing
  );
  assert.equal(cats.length, 2);
  assert.equal(cats[0].label, "01");
  assert.equal(cats[1].label, "02");
  assert.ok(cats[0].values.HP + cats[0].values.HC + cats[0].values.other > 0);
});
