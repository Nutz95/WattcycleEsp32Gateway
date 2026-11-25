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
    document: {
      createElement: function (tag) {
        return {
          tagName: String(tag).toUpperCase(),
          className: "",
          hidden: false,
          textContent: "",
          childNodes: [],
          appendChild: function (child) {
            this.childNodes.push(child);
            return child;
          },
          replaceChildren: function () {
            this.childNodes = [];
          },
          scrollIntoView: function () {},
        };
      },
    },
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
    "tariffTempoCalendar.js",
    "tariffSummaryRows.js",
  ];
  sandbox.Intl = Intl;
  for (const file of files) {
    const code = fs.readFileSync(path.join(here, file), "utf8");
    vm.runInNewContext(code, sandbox, { filename: file });
  }
  return sandbox;
}

test("timezone list exports TIMEZONES not OPTIONS", () => {
  const { WattcycleTariffTimezones } = loadSandbox();
  assert.ok(Array.isArray(WattcycleTariffTimezones.TIMEZONES));
  assert.equal(WattcycleTariffTimezones.OPTIONS, undefined);
  assert.equal(WattcycleTariffTimezones.isKnownTimezone("Europe/Paris"), true);
});

test("createPanel returns a single toggleable calendar host", () => {
  const { WattcycleTariffTempoCalendar } = loadSandbox();
  const panel = WattcycleTariffTempoCalendar.createPanel();
  assert.equal(panel.root.className, "tempo-cal-panel");
  assert.equal(panel.host.hidden, true);
  assert.equal(typeof panel.toggle, "function");
});

test("tempo summary label uses provider catalog not raw id", () => {
  const { WattcycleTariffSummaryRows, WattcycleSubscriptionMigrate, WattcycleTariffProviderDefaults } =
    loadSandbox();
  const cfg = WattcycleSubscriptionMigrate.migrate({
    providers: WattcycleTariffProviderDefaults.defaultProviders(),
    tempoCalendar: { today: "blue", tomorrow: "white", source: "calendrier_tempo" },
  });
  const rows = WattcycleTariffSummaryRows.buildSummary(cfg);
  const tempo = rows.find(function (row) {
    return row.kind === "tempo-days";
  });
  assert.ok(tempo);
  assert.equal(tempo.sourceLabel, "Calendrier Tempo");
  assert.equal(tempo.source, undefined);
});
