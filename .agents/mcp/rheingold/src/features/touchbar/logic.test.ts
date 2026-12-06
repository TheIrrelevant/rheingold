/*
 * ---metadata---
 * type: app-test
 * @description: Touchbar writer (ADR 0015): record transitions, the shared contract v1 fixtures (the app decodes the same files), file names, staleness, and the rule over an in-memory store (no host no write, session end, sweep, starter only on prompts).
 * @layer: business
 * @depends: features/touchbar/index.ts, kernel/hook-rule.ts
 * last-updated: 2026-12-06
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: cursor workspace root and model through the rule (ADR 0015 amendments 1-2); earlier: create (plan item 15, slice 1d)
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { AgentHost, HookEvent } from "../../kernel/index.ts";
import { fileName, isStale, nextRecord, STALE_MS, touchbarRule, type Facts, type TouchbarRecord, type TouchbarStore } from "./index.ts";

const fixture = (name: string): TouchbarRecord =>
  JSON.parse(readFileSync(join(fileURLToPath(new URL(".", import.meta.url)), "fixtures", "v1", name), "utf8"));

const facts = (over: Partial<Facts> & { now: number }): Facts => ({
  host: "claude", session: "s", child: false, origin: () => undefined, ...over
});

test("fixture working: prompt then an allowed tool", () => {
  const f = { host: "claude" as AgentHost, session: "fixture-1", child: false, cwd: "/work/ExampleApp", transcript: "/t/fixture-1.jsonl" };
  const started = nextRecord(undefined, { kind: "prompt" }, { ...f, now: 1000, origin: () => ({ bundleId: "com.todesktop.cursor", pids: [42, 7] }) });
  const tooled = nextRecord(started, { kind: "tool", tool: "Edit" }, { ...f, now: 2000, origin: () => assert.fail("origin is read on create only") });
  assert.deepEqual(tooled, fixture("working.json"));
  assert.equal(JSON.stringify(tooled), JSON.stringify(fixture("working.json")), "key order is the contract order");
});

test("fixture waiting: a permission prompt keeps the turn and the tool", () => {
  const f = { host: "codex" as AgentHost, session: "fixture-2", child: false, cwd: "/work/Rheingold" };
  let r = nextRecord(undefined, { kind: "prompt" }, { ...f, now: 1000, origin: () => ({ pids: [99] }) });
  r = nextRecord(r, { kind: "tool", tool: "Bash" }, { ...f, now: 2000, origin: () => undefined });
  r = nextRecord(r, { kind: "waiting" }, { ...f, now: 3000, origin: () => undefined });
  assert.deepEqual(r, fixture("waiting.json"));
});

test("fixture stopped-child: a spawned Pi child that stopped", () => {
  const f = { host: "pi" as AgentHost, session: "pi-fixture-3", child: true, cwd: "/work", origin: () => undefined };
  let r = nextRecord(undefined, { kind: "prompt" }, { ...f, now: 1000 });
  r = nextRecord(r, { kind: "stop" }, { ...f, now: 5000 });
  assert.deepEqual(r, fixture("stopped-child.json"));
});

test("fixture cursor-model: the payload model is stored and kept when a later event lacks it", () => {
  const f = { host: "cursor" as AgentHost, session: "fixture-4", child: false, cwd: "/work/Repo", origin: () => undefined };
  let r = nextRecord(undefined, { kind: "prompt" }, { ...f, now: 1000, model: " grok-5-code " });
  r = nextRecord(r, { kind: "stop" }, { ...f, now: 4000 });
  assert.deepEqual(r, fixture("cursor-model.json"));
  assert.equal(JSON.stringify(r), JSON.stringify(fixture("cursor-model.json")), "key order is the contract order");
});

test("a tool after waiting clears it; same phase keeps phaseSince; start never overwrites", () => {
  let r = nextRecord(undefined, { kind: "prompt" }, facts({ now: 10 }));
  r = nextRecord(r, { kind: "waiting" }, facts({ now: 20 }));
  r = nextRecord(r, { kind: "waiting" }, facts({ now: 30 }));
  assert.equal(r.phaseSince, 20);
  r = nextRecord(r, { kind: "tool", tool: "Read" }, facts({ now: 40 }));
  assert.equal(r.phase, "working");
  assert.equal(r.phaseSince, 40);
  const kept = nextRecord(r, { kind: "start" }, facts({ now: 50 }));
  assert.equal(kept.phase, "working");
  assert.equal(kept.updatedAt, 50);
  const fresh = nextRecord(undefined, { kind: "start" }, facts({ now: 60, cwd: "/a" }));
  assert.equal(fresh.phase, "idle");
  assert.equal(fresh.turnStartedAt, null);
});

test("file names and staleness", () => {
  assert.equal(fileName("cursor", "ab/c..d e"), "cursor.abcde.json");
  assert.equal(fileName("claude", "unknown"), undefined);
  assert.equal(fileName("claude", "///"), undefined);
  assert.equal(isStale(undefined, 0), true);
  assert.equal(isStale({ updatedAt: "x" } as unknown as TouchbarRecord, 0), true);
  assert.equal(isStale(fixture("working.json"), 2000 + STALE_MS), false);
  assert.equal(isStale(fixture("working.json"), 2001 + STALE_MS), true);
});

function memoryStore(): TouchbarStore & { files: Map<string, TouchbarRecord> } {
  const files = new Map<string, TouchbarRecord>();
  return {
    files,
    read: (n) => files.get(n),
    write: (n, r) => void files.set(n, r),
    remove: (n) => void files.delete(n),
    list: () => [...files.keys()],
    sweepDue: () => false
  };
}

test("the rule: no host no write, prompt starts the bar, session end removes, create sweeps stale records", () => {
  const store = memoryStore();
  let now = STALE_MS + 1_000_000;
  let starts = 0;
  const rule = touchbarRule({ store, now: () => now, child: false, origin: () => undefined, starter: { ensureRunning: () => void starts++ } });
  const ev = (host?: AgentHost): HookEvent => ({ session: "abc", payload: { cwd: "/w" }, host });
  store.files.set("claude.old.json", { ...fixture("working.json"), updatedAt: 1 });

  rule.onPrompt?.({ ...ev(), prompt: "", rawPrompt: "", state: () => ({}) as never });
  assert.equal(store.files.size, 1, "no host: nothing written");
  assert.equal(starts, 0);

  rule.onPrompt?.({ ...ev("claude"), prompt: "", rawPrompt: "", state: () => ({}) as never });
  assert.deepEqual([...store.files.keys()], ["claude.abc.json"], "created, stale record swept");
  assert.equal(starts, 1);

  now += 5;
  rule.onNotification?.({ ...ev("claude"), kind: "idle_prompt" });
  assert.equal(store.files.get("claude.abc.json")?.phase, "working", "only permission prompts mean waiting");
  rule.onNotification?.({ ...ev("claude"), kind: "permission_prompt" });
  assert.equal(store.files.get("claude.abc.json")?.phase, "waiting");

  rule.onSessionEnd?.(ev("claude"));
  assert.equal(store.files.size, 0);
});

test("the rule: Cursor without cwd takes the first workspace root and stores the model", () => {
  const store = memoryStore();
  const rule = touchbarRule({ store, now: () => 1000, child: false, origin: () => undefined });
  const payload = { workspace_roots: ["/work/Repo", "/other"], model: "grok-4.7" };
  rule.onPrompt?.({ session: "c1", payload, host: "cursor", prompt: "", rawPrompt: "", state: () => ({}) as never });
  const r = store.files.get("cursor.c1.json");
  assert.equal(r?.cwd, "/work/Repo");
  assert.equal(r?.model, "grok-4.7");
});
