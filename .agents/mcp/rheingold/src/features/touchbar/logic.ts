/*
 * ---metadata---
 * type: app-source
 * @description: Touchbar state writer logic (ADR 0015), pure: the state contract v1 record of Touchbar Rheingold, its transitions per hook change (prompt, tool, post-tool, waiting, stop, start), the file name of a session and the 12 h staleness; the ports the rule needs.
 * @layer: business
 * @depends: kernel/hook-rule.ts (AgentHost), .agents/packages/touchbar-rheingold ARCHITECTURE.md section 9 (contract)
 * last-updated: 2026-12-06
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: optional model field from the payload, kept like transcript (ADR 0015 amendment 1)
 */
import type { AgentHost } from "../../kernel/index.ts";

export type Phase = "idle" | "working" | "waiting" | "stopped";

export interface Origin {
  bundleId?: string;
  pids: number[];
}

/** One session record of the state contract v1; key order is the written order. */
export interface TouchbarRecord {
  v: 1;
  host: AgentHost;
  session: string;
  cwd: string;
  phase: Phase;
  phaseSince: number;
  turnStartedAt: number | null;
  updatedAt: number;
  tool: string | null;
  child: boolean;
  inWorkspace: boolean;
  origin?: Origin;
  transcript?: string;
  /** Model id from the hook payload (ADR 0015 amendment 1). */
  model?: string;
}

export type Change =
  | { kind: "prompt" }
  | { kind: "start" }
  | { kind: "tool"; tool: string }
  | { kind: "waiting" }
  | { kind: "stop" };

/** What one hook event knows besides the change. */
export interface Facts {
  host: AgentHost;
  session: string;
  now: number;
  child: boolean;
  cwd?: string;
  transcript?: string;
  model?: string;
  /** Asked only when a record is created (it may walk processes). */
  origin(): Origin | undefined;
}

export const STALE_MS = 12 * 3_600_000;

/** File name of a session record, or undefined when the session cannot be named. */
export function fileName(host: AgentHost, session: string): string | undefined {
  const id = session.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 96);
  return id === "" || session === "unknown" ? undefined : `${host}.${id}.json`;
}

export function isStale(record: TouchbarRecord | undefined, now: number): boolean {
  // Unreadable or foreign data counts as stale, so the sweep clears it.
  return typeof record?.updatedAt !== "number" || now - record.updatedAt > STALE_MS;
}

/** The record after one change. A start event never overwrites a live record. */
export function nextRecord(prev: TouchbarRecord | undefined, change: Change, f: Facts): TouchbarRecord {
  const { now } = f;
  const keepSince = (phase: Phase) => (prev?.phase === phase ? prev.phaseSince : now);
  let phase: Phase;
  let phaseSince: number;
  let turnStartedAt: number | null = prev?.turnStartedAt ?? null;
  let tool: string | null = prev?.tool ?? null;
  switch (change.kind) {
    case "start":
      if (prev) return { ...prev, updatedAt: now };
      phase = "idle";
      phaseSince = now;
      break;
    case "prompt":
      phase = "working";
      phaseSince = now;
      turnStartedAt = now;
      tool = null;
      break;
    case "tool":
      phase = "working";
      phaseSince = keepSince("working");
      turnStartedAt ??= now;
      tool = change.tool || tool;
      break;
    case "waiting":
      phase = "waiting";
      phaseSince = keepSince("waiting");
      break;
    case "stop":
      phase = "stopped";
      phaseSince = keepSince("stopped");
      break;
  }
  const record: TouchbarRecord = {
    v: 1,
    host: f.host,
    session: f.session,
    cwd: f.cwd ?? prev?.cwd ?? "",
    phase,
    phaseSince,
    turnStartedAt,
    updatedAt: now,
    tool,
    child: f.child,
    inWorkspace: true
  };
  const origin = prev ? prev.origin : f.origin();
  if (origin) record.origin = origin;
  const transcript = f.transcript ?? prev?.transcript;
  if (transcript) record.transcript = transcript;
  const model = f.model?.trim().slice(0, 128) || prev?.model;
  if (model) record.model = model;
  return record;
}

/** Where records live; atomic writes, the app only reads. */
export interface TouchbarStore {
  read(name: string): TouchbarRecord | undefined;
  write(name: string, record: TouchbarRecord): void;
  remove(name: string): void;
  list(): string[];
  /** True at most once an hour (marker file); the caller then sweeps. */
  sweepDue(now: number): boolean;
}

/** Starts the info bar when it is not running (ADR 0007); never waits for it. */
export interface AppStarter {
  ensureRunning(now: number): void;
}
