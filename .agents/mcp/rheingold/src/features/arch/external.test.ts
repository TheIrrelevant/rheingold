/*
 * ---metadata---
 * type: test
 * @description: ArchChecker over the real arch-check package (12d-4): this package (profile B) checks clean, the arch-check package (profile C) checks clean, a folder without AGENTS.md gives undefined.
 * @depends: features/arch/external.ts, infra/fs.ts, infra/paths.ts, infra/root.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Profile C package checks clean (close-out C1); earlier: create (12d-4)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFs } from "../../infra/fs.ts";
import { createPaths } from "../../infra/paths.ts";
import { packageDir } from "../../infra/root.ts";
import { createArchChecker } from "./external.ts";

test("arch-check runs through the checker on real packages", () => {
  const pkg = packageDir();
  const paths = createPaths(pkg, "/home/u");
  const checker = createArchChecker(createFs(), paths);
  assert.deepEqual(checker.findings(pkg)?.filter((f) => f.level === "error"), []);
  assert.deepEqual(checker.findings(paths.resolve(pkg, "../../packages/arch-check")), [], "profile C, clean");
  assert.equal(checker.findings(paths.join(pkg, "src")), undefined, "no AGENTS.md");
});
