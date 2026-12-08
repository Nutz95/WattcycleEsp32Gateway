import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function load() {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  const code = fs.readFileSync(path.join(here, "solarAhSeries.js"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "solarAhSeries.js" });
  return sandbox.WattcycleReportsSolarAhSeries;
}

test("day Ah is last-minus-first not lifetime", () => {
  const api = load();
  const ah = api.solarAhFromSeries([
    { t: 1, ah: 100 },
    { t: 2, ah: 112.5 },
  ]);
  assert.equal(ah, 12.5);
});

test("mid-day reset sums both segments not lifetime absolute", () => {
  const api = load();
  const ah = api.dayAhFromCapacitySamples([
    { ah: 200 },
    { ah: 205 },
    { ah: 1 },
    { ah: 4 },
  ]);
  assert.equal(ah, 8);
});

test("cumulative progresses over the period", () => {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  const code = fs.readFileSync(path.join(here, "reportsCumulative.js"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "reportsCumulative.js" });
  const cumul = Array.from(
    sandbox.WattcycleReportsCumulative.cumulativePositive([2, 3, 0, 5])
  );
  assert.deepEqual(cumul, [2, 5, 5, 10]);
});
