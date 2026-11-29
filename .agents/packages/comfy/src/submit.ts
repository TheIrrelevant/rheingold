/*
 * ---metadata---
 * type: app-source
 * @description: Job flow on top of ComfyClient: submit (owner check, upload local images, render, queue, log) and collect (status, download finished outputs, log), cancel.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 * @depends: ./client.ts, ./templates.ts, ./jobs.ts
 */
import { existsSync } from "node:fs";
import { isAbsolute, resolve, sep } from "node:path";
import type { ComfyClient } from "./client.ts";
import { kindOf } from "./outputs.ts";
import { appendJob, localTime, newJobId, paramsHash, readJob, updateJob, type JobRecord } from "./jobs.ts";
import { loadTemplate, render, type ParamValue } from "./templates.ts";

export interface SubmitInput {
  template: string;
  params: Record<string, ParamValue>;
  persona: string;
  label: string;
  /** Folder that comfy_job downloads finished outputs into. */
  destDir: string;
  /** Base for relative local image paths in params. Default: the current directory. */
  root?: string;
  cost?: string;
}

export const LABEL = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;

/** Throws unless `persona` is one of the template owners. */
export function assertOwner(owners: string[], persona: string, template: string): void {
  if (!owners.includes(persona)) {
    throw new Error(`Persona "${persona}" is not an owner of template ${template} (owners: ${owners.join(", ")}). Only an owner may generate with it.`);
  }
}

/** Queues one job and appends its first log line. Image params naming a local file are uploaded first. */
export async function submit(client: ComfyClient, input: SubmitInput): Promise<JobRecord> {
  const label = input.label.toLowerCase();
  if (!LABEL.test(label)) throw new Error(`Invalid label "${input.label}": lowercase letters, digits, and - _ . separators, such as p03-hero`);
  const template = loadTemplate(client.config.workflowsDir, input.template);
  assertOwner(template.meta.owners, input.persona, template.name);
  render(template, input.params); // validate before any upload
  const params = { ...input.params };
  for (const [key, spec] of Object.entries(template.meta.inputs)) {
    const value = params[key];
    if (spec.type !== "image" || typeof value !== "string") continue;
    const base = resolve(input.root ?? process.cwd());
    const local = isAbsolute(value) ? resolve(value) : resolve(base, value);
    if (!existsSync(local)) continue; // already a server-side name
    if (!local.startsWith(base + sep)) throw new Error(`${key}: ${value} is outside the workspace; only workspace files are uploaded`);
    if (kindOf(local) !== "image") throw new Error(`${key}: ${value} is not an image file`);
    params[key] = await client.upload(local);
  }
  const promptId = await client.queue(render(template, params));
  const now = new Date();
  return appendJob(client.config.jobsLog, {
    jobId: newJobId(),
    label,
    persona: input.persona,
    template: template.name,
    kind: template.meta.kind,
    paramsHash: paramsHash(input.params),
    promptId,
    server: client.config.url,
    destDir: input.destDir,
    status: "queued",
    outputs: [],
    queuedAt: localTime(now),
    queuedAtMs: now.getTime(),
    updatedAt: localTime(now),
    cost: input.cost
  });
}

function requireJob(client: ComfyClient, jobId: string): JobRecord {
  const job = readJob(client.config.jobsLog, jobId);
  if (!job) throw new Error(`No job ${jobId} in ${client.config.jobsLog}`);
  return job;
}

/**
 * Current state of a job. When it is done and nothing is downloaded yet, downloads every output into the job's
 * destDir as `<label>-NN.<ext>` and logs the paths. Each change appends one log line.
 */
export async function collect(client: ComfyClient, jobId: string): Promise<JobRecord> {
  const job = requireJob(client, jobId);
  if (job.status === "cancelled" || (job.status === "done" && job.outputs.length) || job.status === "failed") return job;
  const status = await client.status(job.promptId);
  if (status.state === "failed") {
    return updateJob(client.config.jobsLog, job, { status: "failed", error: status.error, runMs: status.runMs, durationMs: Date.now() - job.queuedAtMs });
  }
  if (status.state !== "done") {
    return status.state === job.status ? job : updateJob(client.config.jobsLog, job, { status: status.state });
  }
  const outputs = await client.outputs(job.promptId);
  const saved: string[] = [];
  for (const [index, output] of outputs.entries()) {
    saved.push(await client.download(output, job.destDir, `${job.label}-${String(index + 1).padStart(2, "0")}`));
  }
  return updateJob(client.config.jobsLog, job, { status: "done", outputs: saved, runMs: status.runMs, durationMs: Date.now() - job.queuedAtMs });
}

/** Cancels a queued or running job and logs it. */
export async function cancelJob(client: ComfyClient, jobId: string): Promise<{ job: JobRecord; result: string }> {
  const job = requireJob(client, jobId);
  const result = await client.cancel(job.promptId);
  return { job: result === "not-active" ? job : updateJob(client.config.jobsLog, job, { status: "cancelled" }), result };
}
