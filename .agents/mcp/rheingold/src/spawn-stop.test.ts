/*
 * ---metadata---
 * type: test
 * @description: Checks the Cursor cost proof: a charged run writes the stop file, later spawns refuse, zero or unknown charges pass.
 * last-updated: 2026-10-29
 * last-model: claude-opus-5-5
 * last-change: first version
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { assertNotStopped, chargeCell, recordCharge, SPAWN_STOP } from "./testkit/spawn-stop.test.ts";

test("charge cells for the log", () => {
  assert.equal(chargeCell(0), "charged 0c");
  assert.equal(chargeCell(12.46), "charged 12.5c");
  assert.equal(chargeCell(undefined), "charged n/a");
});

test("zero or unknown charges never stop spawning", () => {
  const root = mkdtempSync(join(tmpdir(), "stop-"));
  assert.equal(recordCharge(root, 0, "klaus"), false);
  assert.equal(recordCharge(root, undefined, "klaus"), false);
  assert.doesNotThrow(() => assertNotStopped(root));
});

test("a charged run stops later Cursor spawns until the stop file is gone", () => {
  const root = mkdtempSync(join(tmpdir(), "stop-"));
  assert.equal(recordCharge(root, 3.2, "clara (grok-4.7, agent a1)", new Date("2026-10-30T10:00:00Z")), true);
  assert.throws(() => assertNotStopped(root), /Cursor spawns are stopped/);
  recordCharge(root, 1, "karl (composer-2.5, agent a2)");
  const text = readFileSync(join(root, SPAWN_STOP), "utf8");
  assert.match(text, /^---\ntype: alert/);
  assert.match(text, /2026-10-30T10:00:00.000Z: clara \(grok-4.7, agent a1\) was charged 3.2c/);
  assert.match(text, /karl \(composer-2.5, agent a2\) was charged 1c/);
  assert.equal(existsSync(join(root, SPAWN_STOP)), true);
});
