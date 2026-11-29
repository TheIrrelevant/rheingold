/*
 * ---metadata---
 * type: test
 * @description: Profile C fixtures: a clean library passes; each rule (surface, vendor in business, business importing an adapter, one adapter per vendor, exports, lines, cycle, stale list) fails on its own.
 * @depends: check-c.ts, agents.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: ## Pure (rheingold close-out C3); earlier: create (rheingold close-out C1)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readAgents } from "./agents.ts";
import { checkProfileC, type CheckInputC } from "./check-c.ts";

const clean = (): Map<string, string> =>
  new Map([
    ["src/index.ts", 'export { run } from "./logic.ts";\nexport type { Port } from "./port.ts";\n'],
    ["src/port.ts", "export interface Port { read(): string }\n"],
    ["src/logic.ts", 'import type { Port } from "./port.ts";\nexport const run = (p: Port) => p.read();\n'],
    ["src/io.ts", 'import { readFileSync } from "node:fs";\nimport { x } from "vendor-lib";\nexport const io = () => readFileSync("a", "utf8") + x;\n'],
    ["src/cli.ts", 'import { io } from "./io.ts";\nimport { run } from "./logic.ts";\nconsole.log(run({ read: io }));\n'],
    ["src/logic.test.ts", 'import { run } from "./logic.ts";\n']
  ]);
const base = (files: Map<string, string>, more: Partial<CheckInputC> = {}): CheckInputC => ({ files, legacy: [], adapters: ["src/io.ts"], entries: [], exports: ["./src/index.ts"], ...more });
const rules = (input: CheckInputC) => checkProfileC(input).findings.filter((f) => f.level === "error").map((f) => f.rule);

test("a clean library passes", () => {
  const report = checkProfileC(base(clean()));
  assert.deepEqual(report.findings, []);
  assert.equal(report.profile, "C");
  assert.equal(report.tests, 1);
});

test("each rule fails on its own", () => {
  const files = clean();
  files.set("src/index.ts", "export const x = 1;\n");
  assert.deepEqual(rules(base(files)), ["surface"]);
  const vendor = clean();
  vendor.set("src/logic.ts", 'import { x } from "vendor-lib";\nexport const run = () => x;\n');
  assert.deepEqual(rules(base(vendor)), ["vendor"]);
  const layer = clean();
  layer.set("src/logic.ts", 'import { io } from "./io.ts";\nexport const run = () => io();\n');
  assert.deepEqual(rules(base(layer)), ["layer"]);
  const twice = clean();
  twice.set("src/io2.ts", 'import { x } from "vendor-lib/sub";\nexport const y = x;\n');
  assert.deepEqual(rules(base(twice, { adapters: ["src/io.ts", "src/io2.ts"] })), ["one-adapter"]);
  assert.deepEqual(rules(base(clean(), { exports: ["./src/index.ts", "./src/logic.ts"] })), ["exports"]);
  const long = clean();
  long.set("src/port.ts", "export {};\n".repeat(201));
  assert.deepEqual(rules(base(long)), ["lines"]);
  const cycle = clean();
  cycle.set("src/a.ts", 'import { b } from "./b.ts";\nexport const a = b;\n');
  cycle.set("src/b.ts", 'import { a } from "./a.ts";\nexport const b = a;\n');
  assert.deepEqual(rules(base(cycle)), ["cycle"]);
});

test("entry files may import adapters and vendors; stale list entries warn", () => {
  const files = clean();
  files.set("src/server.ts", 'import { createServer } from "node:http";\nimport { io } from "./io.ts";\nexport const s = createServer(io);\n');
  assert.deepEqual(rules(base(files, { entries: ["src/server.ts"] })), []);
  const report = checkProfileC(base(clean(), { adapters: ["src/io.ts", "src/gone.ts"] }));
  assert.deepEqual(report.findings.map((f) => [f.level, f.rule]), [["warning", "list-stale"]]);
});

test("a ## Pure vendor may be imported by business, by one file only", () => {
  const files = clean();
  files.set("src/logic.ts", 'import { x } from "pure-lib";\nexport const run = () => x;\n');
  assert.deepEqual(rules(base(files, { pure: ["pure-lib"] })), []);
  files.set("src/other.ts", 'import { y } from "pure-lib";\nexport const z = y;\n');
  assert.deepEqual(rules(base(files, { pure: ["pure-lib"] })), ["one-adapter"]);
});

test("readAgents reads the Adapters, Entry and Pure lists", () => {
  const info = readAgents("---\nprofile: C\n---\n## Adapters\n\n- `src/io.ts`\n\n## Entry\n\n- `src/server.ts`\n\n## Pure\n\n- `chess.js`\n");
  assert.deepEqual([info.adapters, info.entries, info.pure], [["src/io.ts"], ["src/server.ts"], ["chess.js"]]);
});
