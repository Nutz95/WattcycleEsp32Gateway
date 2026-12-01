import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function loadSandbox() {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  const code = fs.readFileSync(path.join(here, "streamFeedSince.js"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "streamFeedSince.js" });
  return sandbox;
}

test("earliestSmartMeterDay picks first SM day", () => {
  const { WattcycleReportsStreamFeedSince } = loadSandbox();
  const day = WattcycleReportsStreamFeedSince.earliestSmartMeterDay([
    { date: "2026-11-01", hasSmartMeter: false },
    { date: "2026-11-10", smartPoints: [{ t: 1, p: 100 }] },
    { date: "2026-11-12", hasSmartMeter: true },
  ]);
  assert.equal(day, "2026-11-10");
});

test("stream feed HC only on/after Smart Meter cutover", () => {
  const sandbox = loadSandbox();
  sandbox.WattcyclePlugFeedById = { fridge: "streamAc", lamp: "grid" };
  const api = sandbox.WattcycleReportsStreamFeedSince;
  assert.equal(api.isStreamFeedOnDay("fridge", "2026-11-09", "2026-11-10"), false);
  assert.equal(api.isStreamFeedOnDay("fridge", "2026-11-10", "2026-11-10"), true);
  assert.equal(api.isStreamFeedOnDay("lamp", "2026-11-12", "2026-11-10"), false);
  assert.equal(api.isStreamFeedOnDay("fridge", "2026-11-12", null), false);
});
