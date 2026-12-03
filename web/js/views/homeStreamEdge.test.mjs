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
  const code = fs.readFileSync(path.join(here, "homeStreamEdge.js"), "utf8");
  vm.runInNewContext(code, sandbox, { filename: "homeStreamEdge.js" });
  return sandbox.WattcycleHomeStreamEdge;
}

test("discharge above AC out injects Stream→Grid", () => {
  const edge = load();
  // batt −2000 W (discharge), AC 500 → +1500 inject
  const model = edge.edgeModel(-2000, 500, 0);
  assert.equal(model.edgeW, 1500);
  assert.equal(model.injecting, true);
});

test("AC above discharge draws Grid→Stream", () => {
  const edge = load();
  const model = edge.edgeModel(-400, 900, 0);
  assert.equal(model.edgeW, -500);
  assert.equal(model.injecting, false);
  assert.equal(model.active, true);
});

test("charge shows Grid→Stream even with zero AC", () => {
  const edge = load();
  const model = edge.edgeModel(800, 0, 0);
  assert.equal(model.edgeW, -800);
  assert.equal(model.injecting, false);
});

test("falls back to stream plugs when consumption missing", () => {
  const edge = load();
  const model = edge.edgeModel(-1000, NaN, 300);
  assert.equal(model.acOutW, 300);
  assert.equal(model.edgeW, 700);
  assert.equal(model.injecting, true);
});
