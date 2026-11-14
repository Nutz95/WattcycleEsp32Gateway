#!/usr/bin/env node
/**
 * Fail the gate when web/js grows god-functions or oversize modules.
 * Limits: max 60 lines / function body, max 500 lines / file (dashboard UI).
 * Remaining debt is frozen in js_guardrails_allowlist.json (must not grow;
 * drop an entry once the function is under the hard limit).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const jsRoot = path.join(repoRoot, "web", "js");
const allowlistPath = path.join(here, "js_guardrails_allowlist.json");

const allowlist = JSON.parse(fs.readFileSync(allowlistPath, "utf8"));
const MAX_FN = Number(allowlist.maxFunctionBodyLines) || 60;
const MAX_FILE = Number(allowlist.maxFileLines) || 500;
const FORBID_NESTED = allowlist.forbidNestedFunctionDeclarations !== false;
const frozen = allowlist.functions || {};
// Hard ratchet: debt may shrink, never grow (entries or per-fn caps sum).
const RATCHET_MAX_ENTRIES = 8;
const RATCHET_MAX_SUM_CAPS = 664;

function walkJs(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkJs(full, out);
      continue;
    }
    if (!entry.name.endsWith(".js")) continue;
    if (entry.name.includes(".test.")) continue;
    out.push(full);
  }
  return out;
}

function relPosix(filePath) {
  return path.relative(jsRoot, filePath).split(path.sep).join("/");
}

function stripNoise(line) {
  // Drop // comments and naive string literals so braces/keywords inside them
  // do not skew depth. Good enough for our IIFE module style.
  let out = "";
  let i = 0;
  let quote = null;
  while (i < line.length) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === "/" && line[i + 1] === "/") break;
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function findFunctions(lines) {
  const found = [];
  let depth = 0;
  const stack = [];
  for (let i = 0; i < lines.length; i += 1) {
    const clean = stripNoise(lines[i]);
    const fnMatch = clean.match(
      /(?:^|[;{}\s])(?:async\s+)?function\s+(\w+)\s*\(/
    );
    if (fnMatch) {
      const name = fnMatch[1];
      found.push({
        name: name,
        start: i,
        end: -1,
        depthAtStart: depth,
        // Nested only if another *named* function is still open (IIFE depth alone
        // does not count — most modules are `(function (global) { ... })(window)`).
        nested: stack.length > 0,
      });
      stack.push(found[found.length - 1]);
    }
    for (const ch of clean) {
      if (ch === "{") depth += 1;
      else if (ch === "}") {
        depth -= 1;
        while (stack.length && stack[stack.length - 1].depthAtStart >= depth) {
          const top = stack.pop();
          if (top.end < 0) top.end = i;
        }
      }
    }
  }
  return found.filter(function (fn) {
    return fn.end >= fn.start;
  });
}

function bodyLines(fn) {
  return fn.end - fn.start + 1;
}

function allowedMax(rel, name) {
  const key = rel + "::" + name;
  if (Object.prototype.hasOwnProperty.call(frozen, key)) {
    return Number(frozen[key]);
  }
  return MAX_FN;
}

const failures = [];
const staleAllow = [];
const files = walkJs(jsRoot);

const frozenKeys = Object.keys(frozen);
const frozenSum = frozenKeys.reduce(function (sum, key) {
  return sum + Number(frozen[key] || 0);
}, 0);
if (frozenKeys.length > RATCHET_MAX_ENTRIES) {
  failures.push(
    "allowlist has " +
      frozenKeys.length +
      " entries (ratchet max " +
      RATCHET_MAX_ENTRIES +
      ") — split debt instead of growing the allowlist"
  );
}
if (frozenSum > RATCHET_MAX_SUM_CAPS) {
  failures.push(
    "allowlist cap sum is " +
      frozenSum +
      " (ratchet max " +
      RATCHET_MAX_SUM_CAPS +
      ") — shrink functions, do not raise caps"
  );
}

for (const file of files) {
  const rel = relPosix(file);
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\n/);
  if (lines.length > MAX_FILE) {
    failures.push(
      rel + ": file has " + lines.length + " lines (max " + MAX_FILE + ")"
    );
  }
  const functions = findFunctions(lines);
  for (const fn of functions) {
    const key = rel + "::" + fn.name;
    const len = bodyLines(fn);
    if (FORBID_NESTED && fn.nested) {
      failures.push(
        key +
          ": nested function declaration at line " +
          (fn.start + 1) +
          " (extract to module scope)"
      );
    }
    const maxAllowed = allowedMax(rel, fn.name);
    if (len > maxAllowed) {
      failures.push(
        key +
          ": " +
          len +
          " lines (max " +
          maxAllowed +
          (maxAllowed > MAX_FN ? ", frozen allowlist" : "") +
          ")"
      );
    }
    if (Object.prototype.hasOwnProperty.call(frozen, key) && len <= MAX_FN) {
      staleAllow.push(key + " is now " + len + " lines — remove from allowlist");
    }
  }
}

for (const key of Object.keys(frozen)) {
  const parts = key.split("::");
  const rel = parts[0];
  const name = parts.slice(1).join("::");
  const full = path.join(jsRoot, ...rel.split("/"));
  if (!fs.existsSync(full)) {
    failures.push(key + ": allowlist entry file missing");
    continue;
  }
  const text = fs.readFileSync(full, "utf8");
  const functions = findFunctions(text.split(/\n/));
  const hit = functions.find(function (fn) {
    return fn.name === name;
  });
  if (!hit) {
    failures.push(key + ": allowlist entry function missing (delete entry)");
  }
}

if (staleAllow.length) {
  for (const msg of staleAllow) failures.push(msg);
}

if (failures.length) {
  console.error("JS guardrails failed:");
  failures.forEach(function (msg) {
    console.error("  - " + msg);
  });
  process.exit(1);
}

console.log(
  "JS guardrails OK (" +
    files.length +
    " files, maxFn=" +
    MAX_FN +
    ", maxFile=" +
    MAX_FILE +
    ", frozen=" +
    Object.keys(frozen).length +
    ")"
);
