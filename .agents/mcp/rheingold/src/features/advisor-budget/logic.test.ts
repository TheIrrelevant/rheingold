/*
 * ---metadata---
 * type: test
 * @description: Advisor budget with a fake Transcript: last main-chain usage (sidechain and cut lines skipped), the note over the limit with the advisor and user names, nothing under it or without a transcript.
 * @depends: features/advisor-budget/index.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { advisorNote, contextTokens, DEFAULT_LIMIT } from "./index.ts";

const line = (tokens: number, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ type: "assistant", message: { usage: { input_tokens: tokens, cache_read_input_tokens: 1000 } }, ...extra });
const transcript = (text: string) => ({ tail: () => text, text: () => text });
const budget = { limit: 50_000, advisorName: "Sage", userName: "the user" };

test("context tokens: last main-chain line wins", () => {
  const text = ['{"usage" cut', line(100_000), line(5, { isSidechain: true })].join("\n");
  assert.equal(contextTokens(transcript(text), "/t.jsonl"), 101_000);
  assert.equal(contextTokens(transcript(""), "/t.jsonl"), undefined);
  assert.equal(contextTokens({ tail: () => undefined, text: () => undefined }, "/missing"), undefined);
  assert.equal(contextTokens(transcript(line(1)), undefined), undefined);
});

test("note only over the limit, with the names from Config", () => {
  assert.equal(advisorNote(transcript(line(10_000)), budget, "/t"), undefined);
  assert.equal(
    advisorNote(transcript(line(120_000)), budget, "/t"),
    "Advisor budget: context is 121k tokens, over the 50k limit. Do not call the advisor (Sage) until the context is back under the limit; suggest /compact to the user instead."
  );
  assert.match(advisorNote(transcript(line(120_000)), { limit: 50_000, userName: "u" }, "/t") ?? "", /call the advisor until/);
  assert.equal(DEFAULT_LIMIT, 400_000);
});
