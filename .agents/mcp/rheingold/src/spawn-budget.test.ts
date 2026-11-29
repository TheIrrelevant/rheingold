/*
 * ---metadata---
 * type: test
 * @description: Checks provider routing guards: Claude usage snapshot, the 90% and unreadable-usage spawn block, the spawn log row, and transcript tokens.
 * last-updated: 2026-11-25
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Cursor token sums removed with the Cursor provider; first version (plan step 7)
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { writeState } from "./testkit/hooks/session-gate.test.ts";
import { onSubagentStop, transcriptUsage } from "./testkit/hooks/spawn-watch.test.ts";
import { durationCell, formatRow, SPAWN_LOG, tokenCell } from "./testkit/spawn-log.test.ts";
import { claudeSpawnBlock, readClaudeUsage, weeklyCell } from "./testkit/usage.test.ts";

const dir = mkdtempSync(join(tmpdir(), "budget-"));
const NOW = 1_800_000_000;

function snapshot(weekly: number, ageSeconds = 30): void {
  const file = join(dir, "usage-snapshot.json");
  writeFileSync(file, JSON.stringify({ at: NOW - ageSeconds, rate_limits: { seven_day: { used_percentage: weekly, resets_at: NOW + 3600 }, five_hour: { used_percentage: 12 } } }));
  process.env.RHEINGOLD_USAGE_FILE = file;
}

test("the snapshot gives weekly usage; stale or missing counts as unreadable", () => {
  snapshot(34);
  assert.deepEqual(
    { ...readClaudeUsage(NOW), weeklyResetsAt: undefined },
    { weekly: 34, fiveHour: 12, weeklyResetsAt: undefined, ageSeconds: 30, fresh: true }
  );
  assert.equal(weeklyCell(readClaudeUsage(NOW)), "34%");
  snapshot(34, 900);
  assert.equal(readClaudeUsage(NOW).fresh, false);
  assert.equal(weeklyCell(readClaudeUsage(NOW)), "n/a");
  process.env.RHEINGOLD_USAGE_FILE = join(dir, "missing.json");
  assert.equal(readClaudeUsage(NOW).fresh, false);
});

test("Claude spawns stop at 90% weekly and when usage is unreadable", () => {
  assert.equal(claudeSpawnBlock({ weekly: 89, fresh: true }), undefined);
  assert.match(claudeSpawnBlock({ weekly: 90, fresh: true }) ?? "", /90% \(limit 90%\).*provider pi/);
  assert.match(claudeSpawnBlock({ fresh: false }) ?? "", /unreadable.*No-extra-cost/);
});

test("the Agent tool is denied over budget and allowed under it", () => {
  const root = mkdtempSync(join(tmpdir(), "budget-root-"));
  const session = `budget-${randomUUID()}`;
  writeState(session, { persona: "elizabeth" });
  const spawn = () => {
    const out = handle(root, { hook_event_name: "PreToolUse", session_id: session, tool_name: "Agent", tool_input: { subagent_type: "clara", model: "sonnet", description: "S1 copy" }, cwd: root });
    return out.kind === "verdict" ? out.verdict : undefined;
  };
  snapshot(95, 0);
  process.env.RHEINGOLD_USAGE_FILE && writeFileSync(process.env.RHEINGOLD_USAGE_FILE, JSON.stringify({ at: Date.now() / 1000, rate_limits: { seven_day: { used_percentage: 95 } } }));
  assert.equal(spawn()?.allow, false);
  writeFileSync(process.env.RHEINGOLD_USAGE_FILE ?? "", JSON.stringify({ at: Date.now() / 1000, rate_limits: { seven_day: { used_percentage: 3 } } }));
  assert.equal(spawn()?.allow, true);
});

test("SubagentStop writes one log row with usage before and after, tokens and duration", () => {
  const root = mkdtempSync(join(tmpdir(), "budget-log-"));
  const session = `budget-${randomUUID()}`;
  const file = join(dir, "live.json");
  process.env.RHEINGOLD_USAGE_FILE = file;
  writeFileSync(file, JSON.stringify({ at: Date.now() / 1000, rate_limits: { seven_day: { used_percentage: 3 } } }));
  writeState(session, { persona: "elizabeth", pendingSpawns: [{ type: "clara", model: "sonnet", task: "S1 copy, 5 posts", before: "3%", at: Date.now() - 190_000 }] });
  writeFileSync(file, JSON.stringify({ at: Date.now() / 1000, rate_limits: { seven_day: { used_percentage: 5 } } }));
  const transcript = join(dir, "agent.jsonl");
  const line = (id: string) => JSON.stringify({ message: { id, model: "claude-sonnet-5-5", usage: { input_tokens: 1000, output_tokens: 2000, cache_creation_input_tokens: 60000, cache_read_input_tokens: 60000 } } });
  writeFileSync(transcript, [line("m1"), line("m1"), "{broken", ""].join("\n"));
  onSubagentStop(root, session, "clara", transcript);
  const log = readFileSync(join(root, SPAWN_LOG), "utf8");
  assert.match(log, /^---\ntype: log/);
  assert.match(log, /\| claude \| claude-code \| claude-sonnet-5-5 \| clara \| S1 copy, 5 posts \| 3% \| 5% \| 123k \| 3m 10s \| done \|/);
});

test("transcript tokens: no transcript gives no usage", () => {
  assert.deepEqual(transcriptUsage(undefined), {});
});

test("log cells: tokens, duration, and pipes inside a task", () => {
  assert.equal(tokenCell(123_456), "123k");
  assert.equal(tokenCell(950), "950");
  assert.equal(durationCell(190_000), "3m 10s");
  assert.equal(durationCell(4_000), "4s");
  const row = formatRow({ host: "mcp", provider: "cursor-sdk", model: "grok-4.7", persona: "klaus", task: "a | b", before: "pool", after: "pool", result: "done", at: new Date("2026-10-30T13:02:00Z") });
  assert.equal(row, "| 2026-10-30 14:02 | mcp | cursor-sdk | grok-4.7 | klaus | a / b | pool | pool | n/a | n/a | done |");
});
