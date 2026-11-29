/*
 * ---metadata---
 * type: test
 * @description: userText: harness hand-backs give no user text; closed harness blocks are dropped; user text around them stays; an unclosed tag swallows nothing.
 * @depends: kernel/prompt-text.ts, testkit/prompts.test.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: fixture moved to testkit/prompts.test.ts so its tests register once (pilot S11); earlier: create (pilot S10c)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { HAND_BACK } from "../testkit/prompts.test.ts";
import { userText } from "./prompt-text.ts";

test("a hand-back from another session has no user text", () => {
  assert.equal(userText(HAND_BACK), "");
});

test("closed harness blocks are dropped, with attributes and across lines", () => {
  const text = 'continue <task-notification id="t1">\nsession end\n</task-notification> please<system-reminder>profile unlock</system-reminder>';
  assert.equal(userText(text), "continue  please");
  assert.equal(userText('<pasted_content id="x">session end</pasted_content>'), "");
  assert.equal(userText("<local-command-stdout>/end</local-command-stdout>ok"), "ok");
});

test("user text next to a block keeps its trigger", () => {
  assert.equal(userText("session end\n<system-reminder>x</system-reminder>").trim(), "session end");
});

test("an unclosed tag in the user's own text swallows nothing", () => {
  assert.equal(userText("profile unlock <agent-message and more"), "profile unlock <agent-message and more");
  assert.equal(userText("a <system-reminder> b"), "a <system-reminder> b");
});

test("other tags and plain text pass unchanged", () => {
  assert.equal(userText("<div>session end</div>"), "<div>session end</div>");
  assert.equal(userText("  example-engineer  "), "  example-engineer  ");
});
