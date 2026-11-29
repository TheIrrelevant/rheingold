/*
 * ---metadata---
 * type: test
 * @description: Checks the local-day experience gate.
 * last-updated: 2026-10-24
 * last-model: claude-opus-5-5
 * last-change: remove the compact gate test
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { sessionEnd } from "./testkit/gates.test.ts";

function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "workspace-gates-"));
  mkdirSync(join(root, ".agents", "handoff"), { recursive: true });
  mkdirSync(join(root, ".agents", "experience"), { recursive: true });
  return root;
}

test("session end blocks until an experience lesson is recorded", () => {
  const root = workspace();
  const blocked = sessionEnd(root);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /experience_add/);
  writeFileSync(join(root, ".agents", "handoff", "workspace.md"), "done\n");
  assert.equal(sessionEnd(root).ok, false);
  writeFileSync(join(root, ".agents", "experience", "workspace-core.md"), "lesson\n");
  const open = sessionEnd(root);
  assert.equal(open.ok, true);
});

test("session end with remaining work needs today's handoff note", () => {
  const root = workspace();
  writeFileSync(join(root, ".agents", "experience", "workspace-core.md"), "lesson\n");
  assert.match(sessionEnd(root, true).reason, /handoff_write/);
  mkdirSync(join(root, ".agents", "handoff", "tasks", "x"), { recursive: true });
  writeFileSync(join(root, ".agents", "handoff", "tasks", "x", "note.md"), "next\n");
  assert.equal(sessionEnd(root, true).ok, true);
});
