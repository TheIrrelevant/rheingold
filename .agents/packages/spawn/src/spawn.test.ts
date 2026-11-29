/*
 * ---metadata---
 * type: test
 * @description: Checks the spawner with a fake provider: protocol prompt, model policy, login, resume, recursion.
 * last-updated: 2026-11-25
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: the fake provider brings its own model rules (Cursor provider removed); earlier: cover the model on resume
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpawner, parsePersonaMarker, type Provider, type RunRequest } from "./index.ts";
import { isChild, resolveModel, SPAWNER_ENV, type ModelRules } from "./policy.ts";

const catalog = [
  { id: "free-2.5", displayName: "Free 2.5", aliases: [] },
  { id: "free-big-4.7", displayName: "Free Big 4.7", aliases: ["big"] },
  { id: "claude-opus-5-5", displayName: "Claude Opus 5.5", aliases: [] }
];

const rules: ModelRules = {
  defaultModel: "free-2.5",
  isIncluded: (model) => model.id.startsWith("free-"),
  paidHint: "is not a free model and bills credit"
};

function fake(loggedIn = true) {
  const calls: Array<{ kind: string; request?: RunRequest; agentId?: string; prompt?: string; modelId?: string }> = [];
  const provider: Provider = {
    id: "fake",
    rules,
    models: async () => catalog,
    status: async () => ({ loggedIn }),
    spawn: async (request) => {
      calls.push({ kind: "spawn", request });
      return { agentId: "agent-1", runId: "run-1", status: "finished", result: "done" };
    },
    resume: async (agentId, prompt, _cwd, modelId) => {
      calls.push({ kind: "resume", agentId, prompt, modelId });
      return { agentId, runId: "run-2", status: "finished", result: "more" };
    }
  };
  return { provider, calls };
}

const personas = (id: string) => ["example-engineer", "nyx"].includes(id);

test("spawn wraps the task in the subagent protocol and defaults to the provider's default model", async () => {
  const { provider, calls } = fake();
  const out = await createSpawner(provider, "/ws", personas).spawn({ persona: "example-engineer", task: "Summarize MEMORY.md." });
  assert.equal(out.agentId, "agent-1");
  assert.equal(out.persona, "example-engineer");
  const request = calls[0].request!;
  assert.equal(request.modelId, "free-2.5");
  assert.equal(request.cwd, "/ws");
  assert.equal(request.mode, "agent");
  assert.equal(parsePersonaMarker(request.prompt), "example-engineer");
  assert.match(request.prompt, /session_begin[\s\S]*persona_select with "example-engineer"[\s\S]*Do not spawn other agents[\s\S]*TASK:\nSummarize MEMORY\.md\./);
});

test("model policy: aliases resolve, paid models need allowPaid, unknown models fail", () => {
  assert.equal(resolveModel(catalog, "Big", rules).id, "free-big-4.7");
  assert.equal(resolveModel(catalog, "Free Big 4.7", rules).id, "free-big-4.7");
  assert.throws(() => resolveModel(catalog, "claude-opus-5-5", rules), /bills credit/);
  assert.equal(resolveModel(catalog, "claude-opus-5-5", rules, true).id, "claude-opus-5-5");
  assert.throws(() => resolveModel(catalog, "gpt-9", rules), /Unknown model[\s\S]*free-2\.5, free-big-4\.7/);
});

test("spawn refuses unknown personas, empty tasks, and logged-out providers before any run", async () => {
  const { provider, calls } = fake(false);
  const spawner = createSpawner(provider, "/ws", personas);
  await assert.rejects(spawner.spawn({ persona: "ghost", task: "x" }), /Unknown persona/);
  await assert.rejects(spawner.spawn({ persona: "nyx", task: "  " }), /task is required/);
  await assert.rejects(spawner.spawn({ persona: "nyx", task: "x" }), /OPENROUTER_API_KEY/);
  assert.equal(calls.length, 0);
});

test("resume sends a follow-up to the same agent", async () => {
  const { provider, calls } = fake();
  const out = await createSpawner(provider, "/ws", personas).resume("agent-1", "Now add a test.");
  assert.equal(out.runId, "run-2");
  assert.equal(calls[0].agentId, "agent-1");
  assert.match(calls[0].prompt!, /Follow-up from the parent agent[\s\S]*Now add a test\./);
  assert.equal(calls[0].modelId, "free-2.5");
});

test("resume keeps the spawn model and applies the model rules to overrides", async () => {
  const { provider, calls } = fake();
  const spawner = createSpawner(provider, "/ws", personas);
  await spawner.spawn({ persona: "example-engineer", task: "x", model: "free-big-4.7" });
  await spawner.resume("agent-1", "next");
  assert.equal(calls[1].modelId, calls[0].request!.modelId);
  await assert.rejects(spawner.resume("agent-1", "next", { model: "claude-opus-5-5" }), /bills credit/);
});

test("a child process cannot spawn", async () => {
  assert.equal(isChild({ [SPAWNER_ENV]: "1" }, 2), true);
  assert.equal(isChild({ [SPAWNER_ENV]: "2" }, 2), false);
  assert.equal(isChild({}, 2), false);
  const { provider } = fake();
  const saved = process.env[SPAWNER_ENV];
  process.env[SPAWNER_ENV] = String(process.pid + 1);
  try {
    await assert.rejects(createSpawner(provider, "/ws", personas).spawn({ persona: "example-engineer", task: "x" }), /must not spawn/);
  } finally {
    if (saved === undefined) {
      delete process.env[SPAWNER_ENV];
    } else {
      process.env[SPAWNER_ENV] = saved;
    }
  }
});
