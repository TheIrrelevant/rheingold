/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/usage.ts in S11b): Shim: usage parsing and the Claude spawn budget rule moved to src/features/spawn (pilot S5b); this keeps readClaudeUsage for hooks/spawn-watch.ts (snapshot path read from RHEINGOLD_USAGE_FILE on every call, as before) until the hooks move (S10).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: claudeSpawnBlock with legacy names (CP2 leak item 1); earlier: bodies moved to features/spawn and infra/usage.ts
 */
import { claudeSpawnBlock as block, parseUsage, type Usage } from "../features/spawn/index.ts";
import { createUsageSnapshot, defaultUsagePath } from "../infra/index.ts";

/** Legacy fixed names (equal to the workspace config) until the hooks move (S9). */
export const LEGACY_SPAWN_NAMES = { userName: "the user", knowledge: "VAULT" };

/** Why a Claude spawn must not start now, or undefined when it may. */
export const claudeSpawnBlock = (usage: Usage): string | undefined => block(usage, LEGACY_SPAWN_NAMES);

export { MAX_AGE_SECONDS, WEEKLY_LIMIT, weeklyCell, type Usage } from "../features/spawn/index.ts";

export function snapshotPath(): string {
  return process.env.RHEINGOLD_USAGE_FILE || defaultUsagePath();
}

/** Reads the snapshot the statusline writes; `now` in epoch seconds. */
export function readClaudeUsage(now = Date.now() / 1000): Usage {
  return parseUsage(createUsageSnapshot(snapshotPath()).read(), now);
}
