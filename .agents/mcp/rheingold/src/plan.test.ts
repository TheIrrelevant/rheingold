/*
 * ---metadata---
 * type: test
 * @description: Checks readPlan for a present and a missing plan.md.
 * last-updated: 2026-11-04
 * last-model: claude-opus-5-5
 * last-change: new
 */
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readPlan } from "./testkit/plan.test.ts";

test("readPlan returns plan.md text", () => {
  const root = mkdtempSync(join(tmpdir(), "plan-"));
  writeFileSync(join(root, "plan.md"), "# Plan\n\n## Now\n- [ ] X\n");
  const plan = readPlan(root);
  assert.equal(plan.exists, true);
  assert.match(plan.text, /- \[ \] X/);
});

test("readPlan reports a missing plan.md without inventing one", () => {
  const plan = readPlan(mkdtempSync(join(tmpdir(), "plan-")));
  assert.equal(plan.exists, false);
  assert.match(plan.text, /missing/);
});
