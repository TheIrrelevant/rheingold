/*
 * ---metadata---
 * type: app-source
 * @description: Spawn log rows: the table head, token and duration cells, one Berlin-time row per run. Pure; the run time is handed in.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b): moved from spawn-log.ts, time injected
 */

export interface SpawnEntry {
  host: string;
  provider: string;
  model: string;
  persona: string;
  task: string;
  before: string;
  after: string;
  tokens?: number;
  durationMs?: number;
  result: string;
  at: Date;
}

export const LOG_HEAD = [
  "---",
  "type: log",
  "description: Sub-agent spawn log (Claude and Cursor), one row per run, written by rheingold. Do not edit by hand.",
  "---",
  "",
  "# Spawn log",
  "",
  "| time | host | provider | model | persona | task | weekly before | weekly after | tokens | duration | result |",
  "|------|------|----------|-------|---------|------|---------------|--------------|--------|----------|--------|",
  ""
].join("\n");

/** The marker that tells a log file already has its table. */
export const LOG_MARKER = "| time | host |";

/** 123456 -> "123k", 950 -> "950", undefined -> "n/a". */
export function tokenCell(tokens: number | undefined): string {
  if (tokens === undefined) {
    return "n/a";
  }
  return tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens);
}

/** 190000 -> "3m 10s". */
export function durationCell(ms: number | undefined): string {
  if (ms === undefined) {
    return "n/a";
  }
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
}

function cell(text: string): string {
  return text.replace(/\|/g, "/").replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Berlin time, "YYYY-MM-DD HH:MM". */
function berlin(at: Date): string {
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }).format(at);
  return parts.replace(",", "");
}

export function formatRow(entry: SpawnEntry): string {
  const cells = [
    berlin(entry.at),
    entry.host,
    entry.provider,
    entry.model,
    entry.persona,
    entry.task,
    entry.before,
    entry.after,
    tokenCell(entry.tokens),
    durationCell(entry.durationMs),
    entry.result
  ].map(cell);
  return `| ${cells.join(" | ")} |`;
}
