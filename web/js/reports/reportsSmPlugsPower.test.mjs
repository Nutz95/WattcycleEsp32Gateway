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
  const code = fs.readFileSync(path.join(here, "reportsSmPlugsPower.js"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "reportsSmPlugsPower.js" });
  return sandbox.WattcycleReportsSmPlugsPower;
}

test("totalPowerPoints sums last-known W across plugs", () => {
  const api = load();
  const points = api.totalPowerPoints({
    date: "2026-12-03",
    plugs: [
      {
        id: "a",
        points: [
          { t: 1000, p: 100 },
          { t: 3000, p: 150 },
        ],
      },
      {
        id: "b",
        points: [
          { t: 2000, p: 50 },
          { t: 3000, p: 80 },
        ],
      },
    ],
  });
  assert.equal(points.length, 3);
  assert.equal(points[0].t, 1000);
  assert.equal(points[0].v, 100);
  assert.equal(points[1].t, 2000);
  assert.equal(points[1].v, 150);
  assert.equal(points[2].t, 3000);
  assert.equal(points[2].v, 230);
});

test("plugDayForDate picks matching day", () => {
  const api = load();
  const day = api.plugDayForDate(
    [{ date: "2026-12-01" }, { date: "2026-12-03", totalWh: 1 }],
    "2026-12-03"
  );
  assert.equal(day.totalWh, 1);
});
