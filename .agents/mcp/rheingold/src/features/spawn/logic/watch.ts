/*
 * ---metadata---
 * type: app-source
 * @description: Claude sub-agent watch: deny an Agent / Task start over the weekly budget or without readable usage, remember allowed starts in the session state, and write one spawn-log row when a sub-agent stops (tokens and model from its transcript). Pure over UsageSnapshot, Transcript, SessionPort and SpawnLogStore; now is handed in.
 * @layer: business
 * @depends: kernel/ports.ts, features/spawn/logic/budget.ts, log-entry.ts, ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: names from WatchDeps (CP2 leak item 1); earlier: create (pilot S7b): moved from hooks/spawn-watch.ts
 */
import type { SessionPort, Transcript, UsageSnapshot, Verdict } from "../../../kernel/index.ts";
import { claudeSpawnBlock, parseUsage, weeklyCell, type SpawnNames } from "./budget.ts";
import { formatRow, LOG_HEAD } from "./log-entry.ts";
import type { SpawnLogStore } from "./ports.ts";

/** Host tool names that start a Claude sub-agent. */
export const AGENT_TOOLS = new Set(["Agent", "Task"]);

export interface PendingSpawn {
  type: string;
  model: string;
  task: string;
  before: string;
  at: number;
}

export interface WatchDeps {
  names: SpawnNames;
  usage: UsageSnapshot;
  transcript: Transcript;
  session: SessionPort;
  log: SpawnLogStore;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

/** PreToolUse on Agent: deny over budget or without readable usage; otherwise remember the start for the log. `now` in ms. */
export function onAgentSpawn(deps: WatchDeps, id: string, input: Record<string, unknown>, now: number): Verdict {
  const usage = parseUsage(deps.usage.read(), now / 1000);
  const block = claudeSpawnBlock(usage, deps.names);
  if (block) {
    return { allow: false, reason: `Spawn budget: ${block}` };
  }
  const state = deps.session.read(id);
  const pending: PendingSpawn = {
    type: text(input.subagent_type) ?? "general-purpose",
    model: text(input.model) ?? "inherit",
    task: text(input.description) ?? "",
    before: weeklyCell(usage),
    at: now
  };
  deps.session.patch(id, "spawn", "pendingSpawns", [...(state.pendingSpawns ?? []), pending]);
  return { allow: true };
}

/** Tokens and model of a sub-agent run, summed once per API message from its transcript. */
export function transcriptUsage(transcript: Transcript, path: string | undefined): { tokens?: number; model?: string } {
  const body = path ? transcript.text(path) : undefined;
  if (body === undefined) {
    return {};
  }
  const seen = new Set<string>();
  let tokens = 0;
  let model: string | undefined;
  for (const line of body.split("\n")) {
    if (!line.includes('"usage"')) {
      continue;
    }
    try {
      const entry = JSON.parse(line);
      const message = entry.message ?? {};
      const usage = message.usage;
      const key = message.id ?? entry.requestId ?? entry.uuid;
      if (!usage || (key && seen.has(key))) {
        continue;
      }
      if (key) {
        seen.add(key);
      }
      model = message.model ?? model;
      tokens += ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"]
        .map((field) => (typeof usage[field] === "number" ? usage[field] : 0))
        .reduce((a, b) => a + b, 0);
    } catch {
      // A partial line is skipped.
    }
  }
  return { tokens: seen.size ? tokens : undefined, model };
}

/** SubagentStop: match the oldest pending spawn of the same type and write one log row. `now` in ms, `at` the row time. */
export function onSubagentStop(deps: WatchDeps, id: string, agentType: string | undefined, transcriptPath: string | undefined, now: number, at: Date): void {
  const state = deps.session.read(id);
  const pending = state.pendingSpawns ?? [];
  const type = agentType || "general-purpose";
  const index = pending.findIndex((p) => p.type === type);
  const start = index >= 0 ? pending[index] : undefined;
  if (index >= 0) {
    deps.session.patch(id, "spawn", "pendingSpawns", pending.filter((_, i) => i !== index));
  }
  const run = transcriptUsage(deps.transcript, transcriptPath);
  deps.log.append(
    LOG_HEAD,
    formatRow({
      host: "claude",
      provider: "claude-code",
      model: run.model ?? start?.model ?? "n/a",
      persona: type,
      task: start?.task ?? "",
      before: start?.before ?? "n/a",
      after: weeklyCell(parseUsage(deps.usage.read(), now / 1000)),
      tokens: run.tokens,
      durationMs: start ? now - start.at : undefined,
      result: "done",
      at
    })
  );
}
