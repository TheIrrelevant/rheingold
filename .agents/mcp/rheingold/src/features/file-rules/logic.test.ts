/*
 * ---metadata---
 * type: test
 * @description: File rules on the in-memory Fs: added Turkish lines blocked, metadata header required except for legacy files, metadata-first reading once per session, Edit result text, files outside the root or in excluded folders skipped.
 * @depends: features/file-rules/index.ts, hosts/index.ts, infra/fakes.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: deps carry the turkish preset (2026-11-30); earlier: create (pilot S7b, before Checkpoint 2)
 */
import { blockedChars } from "../../kernel/index.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEditSnapshot } from "../../hosts/index.ts";
import { memoryFs, memoryTempStore } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import * as rules from "./index.ts";

const HEAD = "/*\n * ---metadata---\n * type: app-source\n * @description: x\n */\n";
const fs = memoryFs({ "/ws/src/a.ts": `${HEAD}const a = 1;\n`, "/ws/src/legacy.ts": "const b = 2;\n" });
const deps: rules.FileRulesDeps = { paths: createPaths("/ws"), snapshot: createEditSnapshot(fs), files: rules.createFileText(fs), seen: rules.createSeenList(memoryTempStore()), blocked: blockedChars("turkish") };
const turkish = String.fromCharCode(0x11f);

test("writes: Turkish lines, metadata header, legacy files", () => {
  assert.equal(rules.checkWrite(deps, "/ws", "/ws/src/a.ts", `${HEAD}const a = "${turkish}";\n`).allow, false);
  assert.equal(rules.checkWrite(deps, "/ws", "/ws/src/new.ts", "const c = 3;\n").allow, false);
  assert.equal(rules.checkWrite(deps, "/ws", "/ws/src/legacy.ts", "const b = 3;\n").allow, true);
  assert.equal(rules.checkWrite(deps, "/ws", "/ws/src/new.ts", `${HEAD}const c = 3;\n`).allow, true);
  assert.equal(rules.checkWrite(deps, "/ws", "/elsewhere/x.ts", "no header").allow, true);
  assert.equal(rules.checkWrite(deps, "/ws", "/ws/node_modules/p/x.ts", "no header").allow, true);
});

test("metadata-first reading: header once per session, then the file", () => {
  const first = rules.checkRead(deps, "/ws", "/ws/src/a.ts", "s1");
  assert.equal(first.allow, false);
  assert.match(first.allow ? "" : first.reason, /Metadata first for \/ws\/src\/a\.ts/);
  assert.equal(rules.checkRead(deps, "/ws", "/ws/src/a.ts", "s1").allow, true);
  assert.equal(rules.checkRead(deps, "/ws", "/ws/src/a.ts", "s2").allow, false);
  assert.equal(rules.checkRead(deps, "/ws", "/ws/src/legacy.ts", "s1").allow, true);
});

test("Edit result text", () => {
  assert.equal(rules.applyEdit(deps.files, "/ws/src/legacy.ts", "2", "3", false), "const b = 3;\n");
  assert.equal(rules.applyEdit(deps.files, "/ws/src/legacy.ts", "zzz", "3", false), undefined);
  assert.equal(rules.applyEdit(deps.files, "/ws/src/missing.ts", "a", "b", true), undefined);
});
