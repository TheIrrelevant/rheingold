/*
 * ---metadata---
 * type: test
 * @description: Checks the handoff protocol: one structured note per project, progress, links, open list.
 * last-updated: 2026-10-24
 * last-model: claude-opus-5-5
 * last-change: cover handoff write, replace, read, missing links, and the open handoff list
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handoffRead, handoffWrite, listOpenHandoffs, type Handoff } from "./testkit/handoff.test.ts";

function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "handoff-"));
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "docs", "PLAN.md"), "---\ndescription: plan\n---\n");
  return root;
}

const note: Handoff = {
  project: "Workspace Hooks",
  session: "abc-123",
  model: "claude-opus-5-5",
  persona: "example-engineer",
  task: "Fix every workspace hook.",
  done: ["metadata (0.1.0)", "turkish", "metadata-first"],
  remaining: ["handoff protocol", "subagent protocol"],
  next: "Write the subagent protocol test first.",
  links: ["docs/PLAN.md", "docs/GONE.md"],
  run: "npm test in .agents/mcp/rheingold",
  notes: "Cursor payloads are not live-tested."
};

test("handoff carries project, session, task, progress, done, remaining, next, and links", () => {
  const root = workspace();
  const result = handoffWrite(root, note);
  assert.equal(result.file, join(".agents", "handoff", "workspace-hooks.md"));
  assert.deepEqual(result.missingLinks, ["docs/GONE.md"]);
  const { text } = handoffRead(root, "workspace hooks");
  assert.match(text, /session: abc-123/);
  assert.match(text, /persona: example-engineer/);
  assert.match(text, /status: open/);
  assert.match(text, /progress: 3\/5/);
  assert.match(text, /## Task\n\nFix every workspace hook\./);
  assert.match(text, /- \[x\] metadata \(0\.1\.0\)/);
  assert.match(text, /- \[ \] subagent protocol/);
  assert.match(text, /\[docs\/PLAN\.md\]\(\.\.\/\.\.\/docs\/PLAN\.md\)\n/);
  assert.match(text, /docs\/GONE\.md.*\(missing\)/);
  assert.match(text, /## Notes and warnings/);
});

test("a new handoff replaces the old one; one file per project", () => {
  const root = workspace();
  handoffWrite(root, note);
  handoffWrite(root, { ...note, done: [...note.done, ...note.remaining], remaining: [], links: [] });
  assert.deepEqual(readdirSync(join(root, ".agents", "handoff")), ["workspace-hooks.md"]);
  const { text } = handoffRead(root, "Workspace Hooks");
  assert.match(text, /status: done/);
  assert.match(text, /- none/);
  assert.equal(text.includes("## Linked files"), false);
});

test("open handoffs list only projects with remaining work", () => {
  const root = workspace();
  handoffWrite(root, note);
  handoffWrite(root, { ...note, project: "Finished", remaining: [] });
  const open = listOpenHandoffs(root);
  assert.deepEqual(open.map((item) => [item.project, item.progress]), [["Workspace Hooks", "3/5"]]);
  assert.match(handoffRead(root, "nothing here").text, /No handoff note/);
});
