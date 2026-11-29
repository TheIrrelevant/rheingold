/*
 * ---metadata---
 * type: test
 * @description: Tests for the Tools/ registry (listWorkspaceTools, workspaceToolInfo).
 * last-updated: 2026-11-23
 * last-model: claude-opus-5-5 (elizabeth)
 * last-change: create
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listWorkspaceTools, workspaceToolInfo } from "./testkit/workspace-tools.test.ts";

test("lists only Tools/<id>/ folders with a TOOL.md", () => {
  const root = mkdtempSync(join(tmpdir(), "rg-tools-"));
  assert.deepEqual(listWorkspaceTools(root), []);
  mkdirSync(join(root, "Tools", "career-ops"), { recursive: true });
  mkdirSync(join(root, "Tools", "career-ops-data"), { recursive: true });
  writeFileSync(join(root, "Tools", "career-ops", "TOOL.md"), "---\ndescription: Job matching\nowner: greta\n---\nBody\n");
  const tools = listWorkspaceTools(root);
  assert.equal(tools.length, 1);
  assert.equal(tools[0].id, "career-ops");
  assert.equal(tools[0].description, "Job matching");
  assert.equal(tools[0].owner, "greta");
  assert.match(workspaceToolInfo(root, "career-ops").text, /Body/);
  assert.throws(() => workspaceToolInfo(root, "nope"), /Known tools: career-ops/);
});
