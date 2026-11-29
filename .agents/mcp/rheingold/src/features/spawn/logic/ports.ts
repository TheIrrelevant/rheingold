/*
 * ---metadata---
 * type: app-source
 * @description: Ports of the spawn feature: Spawner (the child runner), SpawnLogStore (append-only run table) and SpawnStopStore (the charge stop file). Adapters live in features/spawn/io.ts and external.ts.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b)
 */

/** What a finished child run reports (the fields the log and the stop rule read; the rest passes through). */
export interface RunReport {
  agentId?: string;
  modelId?: string;
  durationMs?: number;
  status?: string;
  persona?: string;
  billedTokens?: number;
  chargedCents?: number;
}

export interface SpawnRequest {
  persona: string;
  task: string;
  model?: string;
  mode?: "agent" | "plan";
  parentSession?: string;
}

/** Runs children; `allowPaid` is never offered (no-extra-cost rule, the user, 2026-10-29). */
export interface Spawner {
  /** The provider's default model id, named in the tool descriptions. */
  readonly defaultModel: string;
  spawn(input: SpawnRequest): Promise<RunReport>;
  resume(agentId: string, message: string, model?: string): Promise<RunReport>;
  models(): Promise<unknown>;
  status(): Promise<unknown>;
}

/** The spawn log table; `head` is written first when the file has no table yet. Never throws. */
export interface SpawnLogStore {
  append(head: string, row: string): void;
}

/** The stop file that halts spawning after a charged run. */
export interface SpawnStopStore {
  /** Workspace-relative path, named in messages. */
  readonly path: string;
  exists(): boolean;
  read(): string | undefined;
  write(text: string): void;
}
