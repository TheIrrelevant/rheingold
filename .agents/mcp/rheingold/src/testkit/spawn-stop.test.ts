/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/spawn-stop.ts in S11b): Shim: the charge stop rule moved to src/features/spawn (pilot S5b). Keeps the old root-based API with the legacy fixed path for its tests until S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: legacy user name passed (CP2 leak item 1); earlier: bodies moved to features/spawn; earlier: first version (plan step 7, option A)
 */
import { join } from "node:path";
import * as spawn from "../features/spawn/index.ts";
import { createFs, createPaths } from "../infra/index.ts";
import { LEGACY_SPAWN_NAMES } from "./usage.test.ts";

export { chargeCell } from "../features/spawn/index.ts";

export const SPAWN_STOP = join("VAULT", "3-Agency", "spawn-stop.md");

const store = (root: string) => spawn.createSpawnStop(createFs(), createPaths(root), SPAWN_STOP);

/** Writes the stop file when a run was charged. Returns true when it stopped spawning. */
export const recordCharge = (root: string, cents: number | undefined, what: string, at = new Date()): boolean =>
  spawn.recordCharge(store(root), cents, what, at, LEGACY_SPAWN_NAMES.userName);

/** Throws while the stop file exists. */
export const assertNotStopped = (root: string): void => spawn.assertNotStopped(store(root), LEGACY_SPAWN_NAMES.userName);
