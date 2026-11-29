/*
 * ---metadata---
 * type: test
 * @description: Pings: event categories per host, silence in children and for hooks another host binding plays, the observe-only reply, the player script path.
 * @depends: features/pings/index.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createPaths } from "../../infra/paths.ts";
import { pingCategory, pingReply, pingScript } from "./index.ts";

test("categories and silence", () => {
  assert.equal(pingCategory("claude", { hook_event_name: "Stop" }, false), "task.complete");
  assert.equal(pingCategory("cursor", { hook_event_name: "beforeSubmitPrompt" }, false), "task.acknowledge");
  assert.equal(pingCategory("claude", { hook_event_name: "Notification", notification_type: "permission_prompt" }, false), "input.required");
  assert.equal(pingCategory("claude", { hook_event_name: "Stop" }, true), undefined);
  assert.equal(pingCategory("claude", { hook_event_name: "Stop", cursor_version: "1" }, false), undefined);
  assert.equal(pingCategory("claude", { hook_event_name: "PreToolUse" }, false), undefined);
});

test("replies and script path", () => {
  assert.equal(pingReply("claude", {}), "");
  assert.equal(pingReply("cursor", { hook_event_name: "beforeSubmitPrompt" }), '{"continue":true}');
  assert.equal(pingReply("cursor", { hook_event_name: "stop" }), "{}");
  assert.equal(pingScript(createPaths("/ws")), "/ws/.agents/packages/warhammer-40k-pings/ping.sh");
});
