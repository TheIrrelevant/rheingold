/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/spawn-log.ts in S11b): Shim: spawn log rows and the log store moved to src/features/spawn (pilot S5b). Keeps the old root-based API for hooks/spawn-watch.ts and its tests, with the legacy fixed path, until the hooks move (S10).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/spawn; earlier: first version (plan step 7)
 */
import { join } from "node:path";
import * as spawn from "../features/spawn/index.ts";
import { createFs, createLog, createPaths } from "../infra/index.ts";

export { durationCell, tokenCell } from "../features/spawn/index.ts";

export const SPAWN_LOG = join("VAULT", "3-Agency", "spawn-log.md");

export type SpawnEntry = Omit<spawn.SpawnEntry, "at"> & { at?: Date };

export const formatRow = (entry: SpawnEntry): string => spawn.formatRow({ ...entry, at: entry.at ?? new Date() });

/** Appends one row; creates the log with its header first. Never throws: a log failure must not break a spawn. */
export function appendSpawnLog(root: string, entry: SpawnEntry): void {
  try {
    spawn.createSpawnLog(createFs(), createPaths(root), SPAWN_LOG, createLog()).append(spawn.LOG_HEAD, formatRow(entry));
  } catch (error) {
    process.stderr.write(`rheingold spawn log: ${error instanceof Error ? error.message : String(error)}\n`);
  }
}
