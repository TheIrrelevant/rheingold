/*
 * ---metadata---
 * type: app-source
 * @description: Append-only JSON lines job log: one line per queue and per status change; the latest line of a job id is its current record.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import type { JobState } from "./outputs.ts";

export interface JobRecord {
  jobId: string;
  /** Short human label, such as p03-hero; the generate gate matches it. */
  label: string;
  persona: string;
  template: string;
  kind: string;
  /** sha256 (first 16 hex) of the params, so a run is traceable without copying long prompts. */
  paramsHash: string;
  promptId: string;
  /** Server base URL (never the token). */
  server: string;
  /** Folder that finished outputs are downloaded into. */
  destDir: string;
  status: JobState | "cancelled";
  outputs: string[];
  queuedAt: string;
  /** Epoch ms of queuedAt, for durations. */
  queuedAtMs: number;
  updatedAt: string;
  /** Wall time from queue to done, and server run time, in ms. */
  durationMs?: number;
  runMs?: number;
  /** Optional cost note (own GPU: usually none); free text such as "0 EUR, local GPU". */
  cost?: string;
  error?: string;
}

/** "YYYY-MM-DD HH:MM:SS" in RHEINGOLD_TZ (an IANA zone such as Europe/Berlin), else the system zone. */
export function localTime(at = new Date(), zone = process.env.RHEINGOLD_TZ || undefined): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone, dateStyle: "short", timeStyle: "medium" }).format(at);
}

/** Stable hash of params: keys sorted, so order does not matter. */
export function paramsHash(params: Record<string, unknown>): string {
  const sorted = Object.fromEntries(Object.keys(params).sort().map((key) => [key, params[key]]));
  return createHash("sha256").update(JSON.stringify(sorted)).digest("hex").slice(0, 16);
}

export function newJobId(): string {
  return `job-${randomUUID().slice(0, 8)}`;
}

export function appendJob(log: string, record: JobRecord): JobRecord {
  mkdirSync(dirname(log), { recursive: true });
  appendFileSync(log, `${JSON.stringify(record)}\n`);
  return record;
}

/** Latest record per job id, in first-queued order. Broken lines are skipped. */
export function readJobs(log: string): JobRecord[] {
  if (!existsSync(log)) return [];
  const jobs = new Map<string, JobRecord>();
  for (const line of readFileSync(log, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const record = JSON.parse(line) as JobRecord;
      if (record.jobId) jobs.set(record.jobId, record);
    } catch {
      // A half-written line from a crash: ignore it.
    }
  }
  return [...jobs.values()];
}

export function readJob(log: string, jobId: string): JobRecord | undefined {
  return readJobs(log).find((job) => job.jobId === jobId);
}

/** Appends an updated copy of the job and returns it. */
export function updateJob(log: string, job: JobRecord, change: Partial<JobRecord>): JobRecord {
  return appendJob(log, { ...job, ...change, updatedAt: localTime() });
}
