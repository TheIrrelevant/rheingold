/*
 * ---metadata---
 * type: app-source
 * @description: UsageSnapshot adapter: raw text of the statusline usage snapshot; the path is handed in (today RHEINGOLD_USAGE_FILE or ~/.claude/usage-snapshot.json, from Config in S4).
 * @layer: infra
 * @depends: node:fs, node:os, node:path, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { UsageSnapshot } from "../kernel/index.ts";

/** Today's default location (usage.ts snapshotPath without the env override). */
export const defaultUsagePath = (): string => join(homedir(), ".claude", "usage-snapshot.json");

export function createUsageSnapshot(path: string): UsageSnapshot {
  return {
    read: () => {
      try {
        return existsSync(path) ? readFileSync(path, "utf8") : undefined;
      } catch {
        return undefined;
      }
    }
  };
}
