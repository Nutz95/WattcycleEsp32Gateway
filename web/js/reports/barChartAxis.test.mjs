import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function load() {
  const sandbox = {
    window: {},
    console,
    document: { createElement: function () { return {}; } },
  };
  sandbox.window = sandbox;
  const code = fs.readFileSync(path.join(here, "barChart.js"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "barChart.js" });
  return sandbox.WattcycleReportsBars;
}

test("niceCeil keeps sub-Ah scales readable", () => {
  const api = load();
  assert.equal(api.niceCeil(0.58), 1);
  assert.equal(api.niceCeil(0.12), 0.2);
  assert.equal(api.niceCeil(2.1), 5);
});

test("formatAxis keeps decimals below 10", () => {
  const api = load();
  assert.equal(api.formatAxis(0.58, 2), "0.58");
  assert.equal(api.formatAxis(0, 2), "0");
  assert.equal(api.formatAxis(12.4, 1), "12.4");
});
