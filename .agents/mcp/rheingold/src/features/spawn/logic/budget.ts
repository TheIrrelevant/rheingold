/*
 * ---metadata---
 * type: app-source
 * @description: Spawn budget rules: parse the Claude usage snapshot (weekly and 5-hour percent, freshness), the Claude spawn block, the charge cell and the stop file (a charged run stops spawning until the user deletes the file). Pure; now and the stores are handed in.
 * @layer: business
 * @depends: features/spawn/logic/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: user name and knowledge folder from SpawnNames (CP2 leak item 1); earlier: create (pilot S5b): moved from usage.ts and spawn-stop.ts
 */
import type { SpawnStopStore } from "./ports.ts";

/** Spawns stop at this weekly percent; work goes to spawn_agent (Pi, OpenRouter free models) instead. */
export const WEEKLY_LIMIT = 90;
/** A snapshot older than this is unreadable: the statusline is not running. */
export const MAX_AGE_SECONDS = 600;

export interface Usage {
  weekly?: number;
  fiveHour?: number;
  weeklyResetsAt?: number;
  ageSeconds?: number;
  fresh: boolean;
}

function num(value: unknown): number | undefined {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
}

/** Parses the snapshot the statusline writes: {"at": <epoch s>, "rate_limits": {...}}; `now` in epoch seconds. */
export function parseUsage(text: string | undefined, now: number): Usage {
  if (text === undefined) {
    return { fresh: false };
  }
  try {
    const data = JSON.parse(text);
    const limits = data.rate_limits ?? {};
    const at = num(data.at);
    const ageSeconds = at === undefined ? undefined : Math.max(0, Math.round(now - at));
    const weekly = num(limits.seven_day?.used_percentage);
    return {
      weekly,
      fiveHour: num(limits.five_hour?.used_percentage),
      weeklyResetsAt: num(limits.seven_day?.resets_at),
      ageSeconds,
      fresh: ageSeconds !== undefined && ageSeconds <= MAX_AGE_SECONDS && weekly !== undefined
    };
  } catch {
    return { fresh: false };
  }
}

/** Weekly percent as a log cell: "34%" or "n/a". */
export function weeklyCell(usage: Usage): string {
  return usage.fresh && usage.weekly !== undefined ? `${Math.round(usage.weekly)}%` : "n/a";
}

/** The user and the knowledge folder the spawn texts name (from Config). */
export interface SpawnNames {
  userName: string;
  knowledge: string;
}

/** Why a Claude spawn must not start now, or undefined when it may. */
export function claudeSpawnBlock(usage: Usage, names: SpawnNames): string | undefined {
  const rest = `personal or ${names.knowledge} work waits or goes to ${names.userName}.`;
  if (!usage.fresh) {
    return `Claude usage is unreadable (no fresh ~/.claude/usage-snapshot.json; the statusline writes it every 60 s). No-extra-cost rule: do not spawn a Claude sub-agent; use spawn_agent (provider pi, an OpenRouter :free model) for code and technical work only; ${rest}`;
  }
  if ((usage.weekly ?? 0) >= WEEKLY_LIMIT) {
    return `Claude weekly usage is ${Math.round(usage.weekly ?? 0)}% (limit ${WEEKLY_LIMIT}%). Route code and technical work to spawn_agent (provider pi, an OpenRouter :free model); ${rest}`;
  }
  return undefined;
}

/** "charged 0c", "charged 12.5c" or "charged n/a" for the log. */
export function chargeCell(cents: number | undefined): string {
  return cents === undefined ? "charged n/a" : `charged ${Math.round(cents * 10) / 10}c`;
}

const stopHead = (user: string): string => [
  "---",
  "type: alert",
  `description: Cursor spawns are stopped because a run was billed beyond the pool. ${user} reviews, then deletes this file to resume.`,
  "---",
  "",
  "# Cursor spawns stopped",
  "",
  `No-extra-cost rule (${user}, 2026-10-29). Check the run in Cursor's usage page and in spawn-log.md, then delete this file.`,
  "",
  ""
].join("\n");

/** Writes the stop file when a run was charged. Returns true when it stopped spawning. */
export function recordCharge(stop: SpawnStopStore, cents: number | undefined, what: string, at: Date, user: string): boolean {
  if (cents === undefined || cents <= 0) {
    return false;
  }
  const entry = `- ${at.toISOString()}: ${what} was charged ${chargeCell(cents).replace("charged ", "")}.\n`;
  stop.write((stop.exists() ? (stop.read() ?? "") : stopHead(user)) + entry);
  return true;
}

/** Throws while the stop file exists. */
export function assertNotStopped(stop: SpawnStopStore, user: string): void {
  if (stop.exists()) {
    throw new Error(`Cursor spawns are stopped: a run was charged (${stop.path}). Tell ${user}; only ${user} deletes that file.`);
  }
}
