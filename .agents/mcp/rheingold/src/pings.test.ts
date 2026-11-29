/*
 * ---metadata---
 * type: test
 * @description: Checks the Warhammer 40k Pings rule: event to category per host, silence for children and duplicate Claude-format runs, host replies.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pingCategory, pingReply } from "./testkit/hooks/pings.test.ts";

const none = {};

test("events map to categories on every host", () => {
  assert.equal(pingCategory("claude", { hook_event_name: "Stop" }, none), "task.complete");
  assert.equal(pingCategory("codex", { hook_event_name: "PermissionRequest" }, none), "input.required");
  assert.equal(pingCategory("cursor", { hook_event_name: "beforeSubmitPrompt" }, none), "task.acknowledge");
  assert.equal(pingCategory("pi", { hook_event_name: "SessionStart" }, none), "session.start");
  assert.equal(pingCategory("claude", { hook_event_name: "PreToolUse" }, none), undefined);
});

test("only permission notifications ask for input", () => {
  assert.equal(pingCategory("claude", { hook_event_name: "Notification", notification_type: "permission_prompt" }, none), "input.required");
  assert.equal(pingCategory("claude", { hook_event_name: "Notification", notification_type: "idle_prompt" }, none), undefined);
});

test("children and Cursor or Codex runs of Claude hooks stay silent", () => {
  assert.equal(pingCategory("pi", { hook_event_name: "Stop" }, { RHEINGOLD_CHILD: "1" }), undefined);
  assert.equal(pingCategory("claude", { hook_event_name: "Stop", cursor_version: "1" }, none), undefined);
  assert.equal(pingCategory("claude", { hook_event_name: "Stop", turn_id: "t" }, none), undefined);
  assert.equal(pingCategory("codex", { hook_event_name: "Stop", turn_id: "t" }, none), "task.complete");
});

test("replies match each host", () => {
  assert.equal(pingReply("claude", { hook_event_name: "Stop" }), "");
  assert.equal(pingReply("cursor", { hook_event_name: "beforeSubmitPrompt" }), JSON.stringify({ continue: true }));
  assert.equal(pingReply("cursor", { hook_event_name: "stop" }), "{}");
});
