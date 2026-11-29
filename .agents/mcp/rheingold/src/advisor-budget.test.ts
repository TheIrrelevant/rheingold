/*
 * ---metadata---
 * type: test
 * @description: Checks the advisor budget: context size from the last main-chain transcript usage, sidechain and cut lines skipped, the 400k note, env override, and the UserPromptSubmit wiring.
 * @depends: src/hooks/advisor-budget.ts, src/hooks/adapters.ts
 * last-updated: 2026-11-15
 * last-model: claude-opus-5-5
 * last-change: first version (plan Next 6, Fable advisor)
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { advisorLimit, advisorNote, contextTokens } from "./testkit/hooks/advisor-budget.test.ts";
import { writeState } from "./testkit/hooks/session-gate.test.ts";

const dir = mkdtempSync(join(tmpdir(), "advisor-"));

function assistant(read: number, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    type: "assistant",
    isSidechain: false,
    message: { usage: { input_tokens: 2, cache_read_input_tokens: read, cache_creation_input_tokens: 1000, output_tokens: 500 } },
    ...extra
  });
}

function transcript(lines: string[]): string {
  const file = join(dir, `${randomUUID()}.jsonl`);
  writeFileSync(file, `${lines.join("\n")}\n`);
  return file;
}

test("context = input + cache read + cache creation of the last main-chain call", () => {
  const file = transcript([assistant(100_000), JSON.stringify({ type: "user", message: { content: "hi" } }), assistant(200_000)]);
  assert.equal(contextTokens(file), 201_002);
});

test("sidechain lines and cut lines are skipped", () => {
  const file = transcript([assistant(150_000), assistant(900_000, { isSidechain: true }), '{"type":"assistant","usage"']);
  assert.equal(contextTokens(file), 151_002);
});

test("missing transcript or no usage gives undefined", () => {
  assert.equal(contextTokens(undefined), undefined);
  assert.equal(contextTokens(join(dir, "none.jsonl")), undefined);
  assert.equal(contextTokens(transcript([JSON.stringify({ type: "user" })])), undefined);
});

test("note only above the 400k limit", () => {
  delete process.env.RHEINGOLD_ADVISOR_MAX_CONTEXT;
  assert.equal(advisorLimit(), 400_000);
  assert.equal(advisorNote(transcript([assistant(398_000)])), undefined);
  const note = advisorNote(transcript([assistant(411_000)]));
  assert.match(note ?? "", /context is 412k tokens, over the 400k limit/);
  assert.match(note ?? "", /Do not call the advisor/);
});

test("limit can be overridden by env", () => {
  process.env.RHEINGOLD_ADVISOR_MAX_CONTEXT = "100000";
  try {
    assert.match(advisorNote(transcript([assistant(150_000)])) ?? "", /over the 100k limit/);
  } finally {
    delete process.env.RHEINGOLD_ADVISOR_MAX_CONTEXT;
  }
});

test("UserPromptSubmit adds the note once a persona is locked", () => {
  const session = `advisor-${randomUUID()}`;
  writeState(session, { persona: "example-engineer" });
  const file = transcript([assistant(450_000)]);
  const outcome = handle(dir, { hook_event_name: "UserPromptSubmit", session_id: session, prompt: "next step", transcript_path: file });
  assert.equal(outcome.kind, "context");
  assert.match(outcome.kind === "context" ? outcome.text ?? "" : "", /Advisor budget/);
  const small = handle(dir, { hook_event_name: "UserPromptSubmit", session_id: session, prompt: "next step", transcript_path: transcript([assistant(50_000)]) });
  assert.doesNotMatch(small.kind === "context" ? small.text ?? "" : "", /Advisor budget/);
});
