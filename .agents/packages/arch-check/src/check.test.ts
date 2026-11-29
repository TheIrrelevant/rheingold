/*
 * ---metadata---
 * type: test
 * @description: Negative controls of arch-check Profile B on in-memory fixture trees: a clean tree passes; each rule catches one planted violation; legacy files only warn; parser cases (inline type imports, comment markers inside strings, multi-line clauses); AGENTS.md reading.
 * @depends: check.ts, parse.ts, agents.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (rheingold pilot S1b)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyB } from "./classify.ts";
import { readAgents } from "./agents.ts";
import { checkProfileB } from "./check.ts";
import { parseImports } from "./parse.ts";

const CLEAN: Record<string, string> = {
  "src/server.ts": 'import { a } from "./features/alpha/index.ts";\nimport { readFileSync } from "node:fs";\nexport const s = [a, readFileSync];\n',
  "src/kernel/index.ts": 'export { type Fs, sum } from "./ports.ts";\n',
  "src/kernel/ports.ts": "export type Fs = { read(p: string): string };\nexport const sum = (a: number, b: number) => a + b;\n",
  "src/infra/fs.ts": 'import { readFileSync } from "node:fs";\nimport type { Fs } from "../kernel/index.ts";\nexport const fs: Fs = { read: (p) => readFileSync(p, "utf8") };\n',
  "src/hosts/engine.ts": 'import { sum } from "../kernel/index.ts";\nexport const run = () => sum(1, 2);\n',
  "src/features/alpha/index.ts": 'export { a } from "./tools.ts";\n',
  "src/features/alpha/tools.ts": 'import { z } from "zod";\nimport { plan } from "./logic.ts";\nexport const a = [z, plan];\n',
  "src/features/alpha/logic.ts": 'import { sum } from "../../kernel/index.ts";\nexport const plan = (y: number) => new Date(y, 0, 1) && sum(1, y);\n',
  "src/features/alpha/io.ts": 'import type { Fs } from "../../kernel/index.ts";\nimport { plan } from "./logic.ts";\nexport const load = (fs: Fs) => [fs.read("x"), plan];\n',
  "src/features/alpha/logic.test.ts": 'import { readFileSync } from "node:fs";\nexport const t = readFileSync;\n'
};

const run = (extra: Record<string, string>, legacy: string[] = []) =>
  checkProfileB({ files: new Map(Object.entries({ ...CLEAN, ...extra })), legacy });
const rulesOf = (extra: Record<string, string>, legacy: string[] = []) =>
  run(extra, legacy).findings.filter((f) => f.level === "error").map((f) => f.rule);

test("a clean tree passes with no findings", () => {
  const report = run({});
  assert.deepEqual(report.findings, []);
  assert.equal(report.declared, 9);
  assert.equal(report.tests, 1);
});

test("node: modules only in infra and entry", () => {
  assert.deepEqual(rulesOf({ "src/features/alpha/logic.ts": 'import { join } from "node:path";\nexport const j = join;\n' }), ["node"]);
  assert.deepEqual(rulesOf({ "src/features/alpha/io.ts": 'import { readFileSync } from "node:fs";\nexport const r = readFileSync;\n' }), ["node"]);
});

test("vendor packages: SDK and zod only in tools.ts, one package per external file", () => {
  assert.deepEqual(rulesOf({ "src/features/alpha/logic.ts": 'import { z } from "zod";\nexport const p = z;\n' }), ["vendor"]);
  assert.deepEqual(
    rulesOf({ "src/features/alpha/external.ts": 'import { a } from "@rheingold/spawn";\nimport { b } from "@rheingold/chess/x";\nexport const e = [a, b];\n' }),
    ["vendor"]
  );
});

test("no import between features, also through an index.ts", () => {
  const beta = { "src/features/beta/index.ts": 'export { b } from "./logic.ts";\n', "src/features/beta/logic.ts": "export const b = 1;\n" };
  const rules = rulesOf({ ...beta, "src/features/alpha/logic.ts": 'import { b } from "../beta/index.ts";\nexport const plan = b;\n' });
  assert.deepEqual(rules, ["feature"]);
});

test("layer matrix: business may not import data, backend may not import data or infra", () => {
  assert.deepEqual(rulesOf({ "src/features/alpha/logic.ts": 'import { load } from "./io.ts";\nexport const plan = load;\n' }), ["layer", "cycle"]);
  assert.deepEqual(rulesOf({ "src/features/alpha/tools.ts": 'import { fs } from "../../infra/fs.ts";\nexport const a = fs;\n' }), ["layer"]);
});

test("storage primitive types only in data, external, infra and entry", () => {
  const rules = rulesOf({ "src/features/alpha/logic.ts": 'import type { Fs } from "../../kernel/index.ts";\nexport const plan = (f: Fs) => f;\n' });
  assert.deepEqual(rules, ["storage-type"]);
});

test("current-time reads are banned in business and shared, date arithmetic is not", () => {
  assert.deepEqual(rulesOf({ "src/features/alpha/logic.ts": "export const plan = () => Date.now();\n" }), ["clock"]);
  assert.deepEqual(rulesOf({ "src/kernel/ports.ts": "export type Fs = {};\nexport const sum = () => new Date();\n" }), ["clock"]);
});

test("an index.ts holds re-exports only", () => {
  assert.deepEqual(rulesOf({ "src/features/alpha/index.ts": 'export { a } from "./tools.ts";\nexport const x = 1;\n' }), ["surface"]);
});

test("unclassified files fail unless legacy; legacy files only warn; stale entries warn", () => {
  const flat = { "src/plan.ts": 'import { readFileSync } from "node:fs";\nexport const p = () => Date.now() && readFileSync;\n' };
  assert.deepEqual(rulesOf(flat), ["unclassified"]);
  const report = run(flat, ["src/plan.ts", "src/gone.ts"]);
  assert.equal(report.errors, 0);
  assert.deepEqual(report.findings.map((f) => `${f.rule}:${f.file}`).sort(), ["legacy-stale:src/gone.ts", "legacy:src/plan.ts"]);
  assert.match(report.findings.find((f) => f.rule === "legacy")?.message ?? "", /node: node:fs; now-reads: 1/);
});

test("declared files may not import legacy files; entry may", () => {
  const flat = { "src/plan.ts": "export const p = 1;\n" };
  assert.deepEqual(rulesOf({ ...flat, "src/kernel/ports.ts": 'import { p } from "../plan.ts";\nexport type Fs = {};\nexport const sum = () => p;\n' }, ["src/plan.ts"]), ["legacy-import"]);
  assert.deepEqual(rulesOf({ ...flat, "src/server.ts": 'import { p } from "./plan.ts";\nexport const s = p;\n' }, ["src/plan.ts"]), []);
});

test("value cycles are errors, type-only cycles are not", () => {
  const pair = (kind: string) => ({
    "src/features/alpha/logic/a.ts": `import ${kind}{ b } from "./b.ts";\nexport const a = 1;\nexport type A = typeof b;\n`,
    "src/features/alpha/logic/b.ts": 'import { a } from "./a.ts";\nexport const b = a;\n'
  });
  assert.deepEqual(rulesOf(pair("")), ["cycle"]);
  assert.deepEqual(rulesOf(pair("type ")), []);
});

test("files over the line limit fail", () => {
  assert.deepEqual(rulesOf({ "src/features/alpha/logic.ts": "export const plan = 1;\n".repeat(201) }), ["lines"]);
});

test("parser: inline type names, comment markers in strings, multi-line clauses", () => {
  const refs = parseImports(
    'const glob = "src/**/*.test.ts";\nimport {\n  a,\n  type B\n} from "./x.ts";\nimport type { C } from "./y.ts";\nexport * from "./z.ts";\n// import { no } from "./no.ts";\nconst m = import("./dyn.ts");\n'
  );
  assert.deepEqual(
    refs.map((r) => [r.spec, r.names.join(","), r.typeOnly]),
    [["./x.ts", "a,B", false], ["./y.ts", "C", true], ["./z.ts", "*", false], ["./dyn.ts", "*", false]]
  );
  assert.deepEqual(refs[0].typeNames, ["B"]);
});

test("AGENTS.md: front matter fields and the legacy list", () => {
  const info = readAgents("---\ntype: package-guide\nprofile: B\nlayer: entry\n---\n\n# x\n\n## Legacy\n\n- `src/a.ts` flat\n- `src/hooks/b.ts`\n\n## Test\n\n- `not/this.ts`\n");
  assert.equal(info.profile, "B");
  assert.equal(info.layer, "entry");
  assert.deepEqual(info.legacy, ["src/a.ts", "src/hooks/b.ts"]);
});

test("src/plugins/*.ts is entry, deeper files are not", () => {
  assert.deepEqual(classifyB("src/plugins/hooks.ts"), { layer: "entry", module: "entry" });
  assert.equal(classifyB("src/plugins/x/y.ts"), undefined);
});
