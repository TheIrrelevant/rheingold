/*
 * ---metadata---
 * type: test
 * @description: B1 through the hook: session end, profile unlock, mode triggers, the bare persona answer and the child marker fire only from the user's own text, never from a hand-back or harness block; outside a block they still fire.
 * @depends: hooks/adapters.ts, hooks/session-gate.ts, testkit/prompts.test.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: fixture from testkit (pilot S11); earlier: create (pilot S10c)
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { readState, writeState } from "./testkit/hooks/session-gate.test.ts";
import { HAND_BACK } from "./testkit/prompts.test.ts";

function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "b1-"));
  for (const id of ["example-engineer", "elizabeth"]) {
    mkdirSync(join(root, ".agents/personas", id), { recursive: true });
    writeFileSync(join(root, ".agents/personas", id, "identity.md"), `---\nname: ${id}\n---\n# ${id}\n`);
  }
  return root;
}

const root = workspace();
const prompt = (session: string, text: string) => handle(root, { hook_event_name: "UserPromptSubmit", session_id: session, prompt: text, cwd: root });
const reminder = "<system-reminder>session end, profile unlock, @Agency, example-engineer</system-reminder>";

test("a hand-back quoting every trigger changes nothing", () => {
  const session = `b1-${randomUUID()}`;
  writeState(session, { persona: "example-engineer" });
  prompt(session, HAND_BACK);
  assert.deepEqual(readState(session), { persona: "example-engineer" });
});

test("triggers inside a harness block do not fire next to plain user text", () => {
  const session = `b1-${randomUUID()}`;
  writeState(session, { persona: "example-engineer" });
  prompt(session, `continue please\n${reminder}`);
  assert.deepEqual(readState(session), { persona: "example-engineer" });
});

test("session end and profile unlock in the user's text still fire with a block present", () => {
  const session = `b1-${randomUUID()}`;
  writeState(session, { persona: "example-engineer" });
  prompt(session, `session end\n${reminder}`);
  assert.equal(readState(session).ending, true);
  const other = `b1-${randomUUID()}`;
  writeState(other, { persona: "example-engineer" });
  prompt(other, `profile unlock for the CV\n${reminder}`);
  assert.equal(readState(other).profileUnlocked, true);
});

test("a mode trigger fires only outside a block", () => {
  const session = `b1-${randomUUID()}`;
  writeState(session, { persona: "example-engineer" });
  prompt(session, `plan the week ${reminder}`);
  assert.equal(readState(session).mode, undefined);
  prompt(session, `@Agency plan the week ${reminder}`);
  assert.equal(readState(session).mode, "agency");
  assert.equal(readState(session).persona, "elizabeth");
});

test("the bare persona answer and the child marker count only from the user's text", () => {
  const fresh = `b1-${randomUUID()}`;
  prompt(fresh, `<task-notification>example-engineer</task-notification>`);
  assert.equal(readState(fresh).persona, undefined);
  prompt(fresh, `example-engineer`);
  assert.equal(readState(fresh).persona, "example-engineer");
  const parent = `b1-${randomUUID()}`;
  writeState(parent, { persona: "example-engineer" });
  prompt(parent, HAND_BACK);
  assert.equal(readState(parent).child, undefined);
});

test("an unclosed tag in the user's own message does not hide the trigger", () => {
  const session = `b1-${randomUUID()}`;
  writeState(session, { persona: "example-engineer" });
  prompt(session, "profile unlock <system-reminder> was cut off");
  assert.equal(readState(session).profileUnlocked, true);
});
