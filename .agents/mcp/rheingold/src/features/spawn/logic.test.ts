/*
 * ---metadata---
 * type: test
 * @description: Spawn feature use cases with fakes: usage parsing and the Claude spawn block, log cells and rows, the charge stop file, logRun / spawnChild with a fake Spawner, and the sub-agent watch over SessionPort, UsageSnapshot and Transcript.
 * @depends: features/spawn/index.ts, features/session/index.ts, infra/fakes.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSessionStore } from "../session/index.ts";
import { memoryTempStore } from "../../infra/fakes.ts";
import * as spawn from "./index.ts";

const NOW = 1_800_000_000;
const names = { userName: "the user", knowledge: "knowledge" };
const snapshot = (weekly: number, age = 30) => JSON.stringify({ at: NOW - age, rate_limits: { seven_day: { used_percentage: weekly } } });

function stopStore(): spawn.SpawnStopStore & { text?: string } {
  const s: spawn.SpawnStopStore & { text?: string } = {
    path: "logs/stop.md",
    exists: () => s.text !== undefined,
    read: () => s.text,
    write: (t) => {
      s.text = t;
    }
  };
  return s;
}

test("usage: fresh, stale, broken, over the limit", () => {
  assert.equal(spawn.weeklyCell(spawn.parseUsage(snapshot(34.4), NOW)), "34%");
  assert.equal(spawn.parseUsage(snapshot(3, 9999), NOW).fresh, false);
  assert.equal(spawn.parseUsage("broken", NOW).fresh, false);
  assert.match(spawn.claudeSpawnBlock(spawn.parseUsage(undefined, NOW), names) ?? "", /unreadable.*personal or knowledge work waits or goes to the user\./);
  assert.match(spawn.claudeSpawnBlock(spawn.parseUsage(snapshot(95), NOW), names) ?? "", /95% \(limit 90%\)/);
  assert.equal(spawn.claudeSpawnBlock(spawn.parseUsage(snapshot(10), NOW), names), undefined);
});

test("log cells and a Berlin-time row with pipes and spaces cleaned", () => {
  assert.equal(spawn.tokenCell(123456), "123k");
  assert.equal(spawn.durationCell(190000), "3m 10s");
  const row = spawn.formatRow({ host: "mcp", provider: "pi", model: "m", persona: "p", task: "a | b\n c", before: "x", after: "y", result: "done", at: new Date("2026-11-29T12:00:00Z") });
  assert.equal(row, "| 2026-11-29 13:00 | mcp | pi | m | p | a / b c | x | y | n/a | n/a | done |");
});

test("a charged run writes the stop file and stops later spawns", async () => {
  const stop = stopStore();
  const rows: string[] = [];
  const spawner: spawn.Spawner = {
    defaultModel: "free-model",
    spawn: async (input) => ({ agentId: "a1", modelId: "free-model", persona: input.persona, status: "finished", chargedCents: 2.5 }),
    resume: async () => ({ status: "finished", chargedCents: 0 }),
    models: async () => [],
    status: async () => ({ loggedIn: true })
  };
  const deps = { names, spawner, log: { append: (_head: string, row: string) => rows.push(row) }, stop, now: () => new Date("2026-11-29T12:00:00Z") };
  await spawn.spawnChild(deps, { persona: "amy", task: "build" });
  assert.match(rows[0], /\| amy \| build \| openrouter \| openrouter \| n\/a \| n\/a \| finished, charged 2.5c \|$/);
  assert.match(stop.text ?? "", /the user reviews/);
  assert.match(stop.text ?? "", /amy \(free-model, agent a1\) was charged 2.5c/);
  await assert.rejects(() => spawn.resumeChild(deps, "a1", "more"), /stopped: a run was charged \(logs\/stop\.md\)\. Tell the user/);
  assert.equal(spawn.recordCharge(stopStore(), 0, "x", new Date(), "the user"), false);
});

test("sub-agent watch: budget gate, pending start, one log row on stop", () => {
  const session = createSessionStore(memoryTempStore());
  const rows: string[] = [];
  const deps = (weekly: number) => ({
    names,
    usage: { read: () => snapshot(weekly) },
    transcript: { tail: () => undefined, text: () => '{"message":{"id":"m1","model":"claude-x","usage":{"input_tokens":1500}}}' },
    session,
    log: { append: (_head: string, row: string) => rows.push(row) }
  });
  assert.equal(spawn.onAgentSpawn(deps(95), "s1", {}, NOW * 1000).allow, false);
  assert.equal(spawn.onAgentSpawn(deps(20), "s1", { subagent_type: "clara", description: "copy" }, NOW * 1000).allow, true);
  assert.equal(session.read("s1").pendingSpawns?.length, 1);
  spawn.onSubagentStop(deps(20), "s1", "clara", "/t.jsonl", NOW * 1000 + 65000, new Date("2026-11-29T12:00:00Z"));
  assert.equal(session.read("s1").pendingSpawns?.length, 0);
  assert.equal(rows[0], "| 2026-11-29 13:00 | claude | claude-code | claude-x | clara | copy | 20% | 20% | 2k | 1m 5s | done |");
});
