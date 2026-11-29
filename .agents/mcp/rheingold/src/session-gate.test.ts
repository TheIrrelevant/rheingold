/*
 * ---metadata---
 * type: test
 * @description: Checks the session-start protocol gate through handle() for Claude and Cursor payloads.
 * last-updated: 2026-11-04
 * last-model: claude-opus-5-5
 * last-change: live-workspace test skips outside the private workspace (public sync E2); earlier: persona_select context points at plan.md; earlier: Cursor MCP tool names
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { personaSkills, workspaceRootFromModule } from "./testkit/catalog.test.ts";
import { handle, isDuplicateRun, reply } from "./testkit/hooks/adapters.test.ts";
import { isOpenTool } from "./testkit/hooks/session-gate.test.ts";

const root = workspaceRootFromModule(dirname(fileURLToPath(import.meta.url)));
/** The private workspace has the personas and skills these tests read; the public copy skips them. */
const LIVE = existsSync(join(root, ".agents/personas/nyx"));
const fresh = () => `gate-${process.pid}-${Math.random().toString(36).slice(2)}`;
const text = (outcome: ReturnType<typeof handle>) => (outcome.kind === "context" ? outcome.text ?? "" : "");
const allowed = (outcome: ReturnType<typeof handle>) => outcome.kind === "verdict" && outcome.verdict.allow;

test("every prompt gets the protocol until a persona is chosen, even an empty one", () => {
  const session_id = fresh();
  assert.match(text(handle(root, { hook_event_name: "UserPromptSubmit", prompt: " ", session_id })), /SESSION PROTOCOL/);
  assert.match(text(handle(root, { hook_event_name: "UserPromptSubmit", prompt: "fix the bug", session_id })), /SESSION PROTOCOL/);
});

test("hard gate blocks every tool except rheingold and its helpers", () => {
  const session_id = fresh();
  const pre = (tool_name: string) => handle(root, { hook_event_name: "PreToolUse", tool_name, tool_input: {}, session_id });
  assert.equal(allowed(pre("Bash")), false);
  assert.equal(allowed(pre("Read")), false);
  assert.equal(allowed(pre("mcp__rheingold__session_begin")), true);
  assert.equal(allowed(pre("ToolSearch")), true);
  assert.equal(allowed(pre("persona_select")), true);
});

test("persona_select unlocks the session and replays the first message", () => {
  const session_id = fresh();
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: " ", session_id });
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "fix the login bug", session_id });
  const bad = handle(root, { hook_event_name: "PostToolUse", tool_name: "mcp__rheingold__persona_select", tool_input: { personaId: "nobody" }, session_id });
  assert.equal(text(bad), "");
  const done = handle(root, { hook_event_name: "PostToolUse", tool_name: "mcp__rheingold__persona_select", tool_input: { personaId: "example-engineer" }, session_id });
  assert.match(text(done), /example-engineer is locked/);
  assert.match(text(done), /fix the login bug/);
  assert.match(text(done), /plan\.md/);
  assert.equal(allowed(handle(root, { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: {}, session_id })), true);
  assert.equal(text(handle(root, { hook_event_name: "UserPromptSubmit", prompt: "next", session_id })), "");
});

test("Cursor payloads use conversation_id and Cursor reply shapes", { skip: LIVE ? false : "live workspace only" }, () => {
  const conversation_id = fresh();
  const pre = { hook_event_name: "preToolUse", tool_name: "Write", tool_input: {}, conversation_id };
  assert.equal(JSON.parse(reply("cursor", pre, handle(root, pre))).permission, "deny");
  const start = { hook_event_name: "sessionStart", conversation_id };
  assert.match(JSON.parse(reply("cursor", start, handle(root, start))).additional_context, /SESSION PROTOCOL/);
  const prompt = { hook_event_name: "beforeSubmitPrompt", prompt: "hi", conversation_id };
  assert.deepEqual(JSON.parse(reply("cursor", prompt, handle(root, prompt))), { continue: true });
  handle(root, { hook_event_name: "postToolUse", tool_name: "MCP:persona_select", tool_input: { personaId: "nyx" }, conversation_id });
  assert.equal(allowed(handle(root, pre)), true);
});

test("a prompt that names a persona unlocks the gate without the MCP", () => {
  const session_id = fresh();
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "fix the bug", session_id });
  const out = text(handle(root, { hook_event_name: "UserPromptSubmit", prompt: "Example Engineer", session_id }));
  assert.match(out, /example-engineer is locked/);
  assert.match(out, /fix the bug/);
  assert.equal(allowed(handle(root, { hook_event_name: "PreToolUse", tool_name: "Read", tool_input: {}, session_id })), true);
  assert.equal(text(handle(root, { hook_event_name: "UserPromptSubmit", prompt: "example-engineer please", session_id: fresh() })).includes("is locked"), false);
});

test("a spawned child's persona marker unlocks the gate", { skip: LIVE ? false : "live workspace only" }, () => {
  const conversation_id = fresh();
  const out = text(handle(root, { hook_event_name: "beforeSubmitPrompt", prompt: "[rheingold persona=nyx]\nYou are a rheingold subagent.\nTASK:\nx", conversation_id }));
  assert.match(out, /nyx is locked/);
  assert.equal(allowed(handle(root, { hook_event_name: "preToolUse", tool_name: "Read", tool_input: {}, conversation_id })), true);
});

test("Claude context reply carries the event name", () => {
  const payload = { hook_event_name: "UserPromptSubmit", prompt: "x", session_id: fresh() };
  const out = JSON.parse(reply("claude", payload, handle(root, payload)));
  assert.equal(out.hookSpecificOutput.hookEventName, "UserPromptSubmit");
});

test("persona skills come from the persona folder and the capability table", { skip: LIVE ? false : "live workspace only" }, () => {
  const nyx = personaSkills(root, "nyx");
  const dune = nyx.available.find((skill) => skill.name === "nyx-dune-part-one");
  assert.equal(dune?.path, ".agents/skills/nyx/dune-part-one/SKILL.md");
  const engineer = personaSkills(root, "example-engineer");
  assert.deepEqual(engineer.missing, []);
  assert.ok(engineer.available.some((skill) => skill.name === "dev-story" && skill.group === "example-engineer"));
});

test("Cursor MCP names of rheingold tools pass the gate before a persona", () => {
  assert.equal(isOpenTool("MCP:session_begin"), true);
  assert.equal(isOpenTool("MCP:persona_select"), true);
  assert.equal(isOpenTool("MCP:handoff_read"), true);
  assert.equal(isOpenTool("MCP:generate_image"), false);
  assert.equal(isOpenTool("Shell"), false);
});

test("Claude hooks inside Cursor are skipped, so each rule runs once", () => {
  assert.equal(isDuplicateRun("claude", { cursor_version: "3.1" }), true);
  assert.equal(isDuplicateRun("cursor", { cursor_version: "3.1" }), false);
  assert.equal(isDuplicateRun("claude", {}), false);
});
