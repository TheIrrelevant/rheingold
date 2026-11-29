/*
 * ---metadata---
 * type: test
 * @description: Tests for the Pi host boundary (hooks/pi.ts): tool name and input mapping, Pi edits[] forms and their result, the persona skill folder.
 * last-updated: 2026-11-25
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: piSkills (persona folder, none before a persona, none in a child)
 * @depends: ./hooks/pi.ts, ./hooks/session-gate.ts
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { applyPiEdits, fromPi, piEdits, piSkills } from "./testkit/hooks/pi.test.ts";
import { writeState } from "./testkit/hooks/session-gate.test.ts";

const root = mkdtempSync(join(tmpdir(), "pi-host-"));

test("read, bash, grep map to Claude tools with an absolute file_path", () => {
  assert.deepEqual(fromPi(root, { tool_name: "read", tool_input: { path: "a.md" }, cwd: root }).tool_input, {
    path: join(root, "a.md"),
    file_path: join(root, "a.md")
  });
  assert.equal(fromPi(root, { tool_name: "bash", tool_input: { command: "ls" } }).tool_name, "Bash");
  assert.equal(fromPi(root, { tool_name: "grep", tool_input: { pattern: "x" } }).tool_name, "Grep");
});

test("write keeps its content; MCP tools pass through unchanged", () => {
  const out = fromPi(root, { tool_name: "write", tool_input: { path: "/x/b.md", content: "hi" } });
  assert.deepEqual(out, { tool_name: "Write", tool_input: { file_path: "/x/b.md", content: "hi" } });
  const mcp = { tool_name: "mcp__rheingold__session_begin", tool_input: { a: 1 } };
  assert.deepEqual(fromPi(root, mcp), mcp);
});

test("piEdits reads arrays, JSON strings, single objects and the legacy pair", () => {
  const one = { oldText: "a", newText: "b" };
  assert.deepEqual(piEdits({ edits: [one] }), [one]);
  assert.deepEqual(piEdits({ edits: JSON.stringify([one]) }), [one]);
  assert.deepEqual(piEdits({ edits: one }), [one]);
  assert.deepEqual(piEdits({ oldText: "a", newText: "b" }), [one]);
});

test("applyPiEdits matches every edit against the original text", () => {
  assert.equal(applyPiEdits("one two three", [{ oldText: "one", newText: "1" }, { oldText: "three", newText: "3" }]), "1 two 3");
  assert.equal(applyPiEdits("abc", [{ oldText: "zzz", newText: "y" }]), undefined);
});

test("edit becomes one Write carrying the whole result", () => {
  const file = join(root, "c.md");
  writeFileSync(file, "line one\nline two\n");
  const out = fromPi(root, { tool_name: "edit", tool_input: { path: file, edits: [{ oldText: "two", newText: "2" }] } });
  assert.deepEqual(out.tool_input, { file_path: file, content: "line one\nline 2\n" });
  assert.equal(out.tool_name, "Write");
});

test("piSkills gives the session persona's folder, nothing before a persona or in a child", () => {
  mkdirSync(join(root, ".agents", "skills", "example-engineer"), { recursive: true });
  const session = `pi-test-${Date.now()}`;
  writeState(session, {});
  assert.deepEqual(piSkills(root, session), { persona: "", child: false, skillPath: undefined });
  writeState(session, { persona: "example-engineer" });
  assert.equal(piSkills(root, session).skillPath, join(root, ".agents", "skills", "example-engineer"));
  writeState(session, { persona: "nobody" });
  assert.equal(piSkills(root, session).skillPath, undefined);
  writeState(session, { persona: "example-engineer", child: true });
  assert.deepEqual(piSkills(root, session), { persona: "example-engineer", child: true, skillPath: undefined });
});
