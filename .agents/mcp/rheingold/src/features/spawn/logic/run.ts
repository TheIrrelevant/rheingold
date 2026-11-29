/*
 * ---metadata---
 * type: app-source
 * @description: Spawn run use cases: refuse while stopped, then log one row per finished run and record a charge (which stops later spawns). Pure over the spawn ports; the run time is handed in.
 * @layer: business
 * @depends: features/spawn/logic/ports.ts, log-entry.ts, budget.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: names from SpawnDeps (CP2 leak item 1); earlier: create (pilot S5b): moved from spawn-tools.ts
 */
import { assertNotStopped, chargeCell, recordCharge, type SpawnNames } from "./budget.ts";
import { formatRow, LOG_HEAD } from "./log-entry.ts";
import type { RunReport, Spawner, SpawnLogStore, SpawnStopStore } from "./ports.ts";

export interface SpawnDeps {
  names: SpawnNames;
  spawner: Spawner;
  log: SpawnLogStore;
  stop: SpawnStopStore;
  now: () => Date;
}

/** Writes one spawn-log row for a finished run, records a charge, and passes the outcome through. */
export function logRun<T extends RunReport>(deps: SpawnDeps, persona: string, task: string, outcome: T): T {
  const budget = "openrouter";
  const who = outcome.persona ?? persona;
  const model = outcome.modelId ?? "n/a";
  deps.log.append(
    LOG_HEAD,
    formatRow({
      host: "mcp",
      provider: "pi",
      model,
      persona: who,
      task,
      before: budget,
      after: budget,
      tokens: outcome.billedTokens,
      durationMs: outcome.durationMs,
      result: `${outcome.status ?? "done"}, ${chargeCell(outcome.chargedCents)}`,
      at: deps.now()
    })
  );
  recordCharge(deps.stop, outcome.chargedCents, `${who} (${model}, agent ${outcome.agentId ?? "n/a"})`, deps.now(), deps.names.userName);
  return outcome;
}

export async function spawnChild(deps: SpawnDeps, input: Parameters<Spawner["spawn"]>[0]) {
  assertNotStopped(deps.stop, deps.names.userName);
  return logRun(deps, input.persona, input.task, await deps.spawner.spawn(input));
}

export async function resumeChild(deps: SpawnDeps, agentId: string, message: string, model?: string) {
  assertNotStopped(deps.stop, deps.names.userName);
  return logRun(deps, "resume", message, await deps.spawner.resume(agentId, message, model));
}
