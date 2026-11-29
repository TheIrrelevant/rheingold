/*
 * ---metadata---
 * type: test
 * @description: Tests for the Pi provider: JSON stream reading (result, 402 error, hook guard, LF framing), model list parsing, free-model rules, args, and the marker start prompt.
 * last-updated: 2026-11-25
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: resolveModel takes the rules before allowPaid; earlier: persona-only skills and appended rule files; first version
 * @depends: ./providers/pi.ts, ./providers/pi-stream.ts, ./prompt.ts, ./policy.ts
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveModel } from "./policy.ts";
import { childPrompt } from "./prompt.ts";
import { contextArgs, parseModelList, personaOf, piArgs, PI_RULES, toOutcome } from "./providers/pi.ts";
import { feed, newState } from "./providers/pi-stream.ts";

const rec = (value: unknown) => `${JSON.stringify(value)}\n`;
const assistant = (extra: Record<string, unknown>) =>
  rec({ type: "message_end", message: { role: "assistant", model: "m:free", usage: { totalTokens: 100, cost: { total: 0 } }, ...extra } });
const hookMsg = rec({ type: "message_end", message: { role: "custom", customType: "rheingold", content: "ctx" } });

function read(stream: string) {
  const state = newState();
  feed(state, feed(state, "", stream), "\n");
  return state;
}

test("a hooked run yields the last assistant text and summed tokens", () => {
  const state = read(
    rec({ type: "session", id: "s1" }) + hookMsg +
    rec({ type: "tool_execution_start", toolName: "read" }) +
    assistant({ stopReason: "toolUse", content: [] }) +
    assistant({ stopReason: "stop", content: [{ type: "thinking", thinking: "x" }, { type: "text", text: "DONE" }] }) +
    rec({ type: "agent_settled", aborted: false })
  );
  const out = toOutcome(state, "s1", 5);
  assert.equal(out.status, "finished");
  assert.equal(out.result, "DONE");
  assert.equal(out.billedTokens, 200);
  assert.equal(out.agentId, "s1");
});

test("a 402 with exit code 0 is an error", () => {
  const state = read(hookMsg + assistant({ stopReason: "error", errorMessage: "402: more credits", content: [] }) + rec({ type: "agent_settled" }));
  const out = toOutcome(state, "s2", 1);
  assert.equal(out.status, "error");
  assert.match(out.error ?? "", /402/);
});

test("a tool before the hook message marks the run unhooked", () => {
  const state = read(rec({ type: "tool_execution_start", toolName: "bash" }) + hookMsg);
  assert.equal(state.unhooked, "bash");
  assert.match(toOutcome(state, "s3", 1).error ?? "", /unhooked: bash/);
});

test("records split across chunks are read on LF only", () => {
  const state = newState();
  const line = rec({ type: "session", id: "a b" });
  let rest = feed(state, "", line.slice(0, 10));
  rest = feed(state, rest, line.slice(10));
  assert.equal(rest, "");
  assert.equal(state.sessionId, "a b");
});

test("model list rows become provider/id; only OpenRouter :free models are included", () => {
  const models = parseModelList("provider  model  context\nopenrouter  google/gemma-4-31b-it:free  262K\nopenrouter  moonshotai/kimi-k2.7-code  262K\n");
  assert.deepEqual(models.map((m) => m.id), ["openrouter/google/gemma-4-31b-it:free", "openrouter/moonshotai/kimi-k2.7-code"]);
  assert.equal(resolveModel(models, "openrouter/google/gemma-4-31b-it:free", PI_RULES).id, "openrouter/google/gemma-4-31b-it:free");
  assert.throws(() => resolveModel(models, "openrouter/moonshotai/kimi-k2.7-code", PI_RULES), /OpenRouter credit/);
  assert.throws(() => resolveModel(models, "gemma", PI_RULES), /Unknown model/);
});

test("args pin the session, model, tools and the spawn exclusions; plan mode only reads", () => {
  const args = piArgs({ modelId: "openrouter/x:free", mode: "plan", prompt: "-task" }, "sid");
  assert.deepEqual(args.slice(args.indexOf("--session-id"), args.indexOf("--session-id") + 2), ["--session-id", "sid"]);
  assert.equal(args[args.indexOf("--tools") + 1], "read,grep,find,ls");
  assert.match(args[args.indexOf("--exclude-tools") + 1], /spawn_\*/);
  assert.deepEqual(args.slice(-2), ["--", "-task"]);
});

test("the marker start prompt skips the MCP start calls and names the real model", () => {
  const text = childPrompt({ persona: "example-engineer", task: "T", startup: "marker", provider: "pi", model: "openrouter/x:free" });
  assert.match(text, /^\[rheingold persona=example-engineer\]/);
  assert.match(text, /Do not call session_begin or persona_select/);
  assert.match(text, /provider pi, model openrouter\/x:free/);
  assert.doesNotMatch(childPrompt({ persona: "example-engineer", task: "T" }), /already done/);
});

test("a child loads only its persona's skills and the rule files; resume finds the persona in the session id", () => {
  assert.deepEqual(contextArgs("example-engineer"), [
    "--no-skills", "--skill", ".agents/skills/example-engineer",
    "--append-system-prompt", "MEMORY.md", "--append-system-prompt", "USER-PREFERENCES.md"
  ]);
  assert.equal(contextArgs("../x").includes("--skill"), false);
  assert.equal(personaOf("rheingold-example-engineer-mwumzhin"), "example-engineer");
  const args = piArgs({ modelId: "openrouter/x:free", mode: "agent", prompt: "p" }, "rheingold-klaus-abc1");
  assert.equal(args[args.indexOf("--skill") + 1], ".agents/skills/klaus");
});
