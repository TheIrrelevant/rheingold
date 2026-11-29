/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the spawn feature. Re-exports only.
 * @layer: surface
 * @depends: features/spawn/logic/ports.ts, log-entry.ts, budget.ts, run.ts, watch.ts, io.ts, external.ts, tools.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hook rule (pilot S9b); earlier: sub-agent watch (pilot S7b); earlier: create (pilot S5b)
 */
export type { RunReport, Spawner, SpawnLogStore, SpawnRequest, SpawnStopStore } from "./logic/ports.ts";
export { durationCell, formatRow, LOG_HEAD, tokenCell, type SpawnEntry } from "./logic/log-entry.ts";
export {
  assertNotStopped,
  chargeCell,
  claudeSpawnBlock,
  MAX_AGE_SECONDS,
  parseUsage,
  recordCharge,
  WEEKLY_LIMIT,
  weeklyCell,
  type SpawnNames,
  type Usage
} from "./logic/budget.ts";
export { logRun, resumeChild, spawnChild, type SpawnDeps } from "./logic/run.ts";
export { AGENT_TOOLS, onAgentSpawn, onSubagentStop, transcriptUsage, type PendingSpawn, type WatchDeps } from "./logic/watch.ts";
export { createPersonaCheck, createSpawnLog, createSpawnStop } from "./io.ts";
export { createPiSpawner } from "./external.ts";
export { registerSpawnTools } from "./tools.ts";
export { spawnBudgetRule } from "./rules.ts";
