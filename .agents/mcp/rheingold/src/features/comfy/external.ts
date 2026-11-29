/*
 * ---metadata---
 * type: app-source
 * @description: ComfyPort over @rheingold/comfy (ADR 0014): client from env (RHEINGOLD_COMFY_URL / RHEINGOLD_COMFY_TOKEN, empty until the user sets them), workflows in <workspace>/comfy/workflows, jobs log in <workspace>/comfy/jobs.jsonl. The only file that imports the package (vendor rule).
 * @layer: external
 * @depends: features/comfy/logic.ts, @rheingold/comfy (file: dependency, .agents/packages/comfy)
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D3, from the public copy's comfy-tools.ts)
 */
import { cancelJob, collect, ComfyClient, listTemplates, readJobs, submit } from "@rheingold/comfy";
import type { ComfyPort } from "./logic.ts";

export interface ComfyOptions {
  root: string;
  /** Env to read the server address from (tests pass the mock's url and {}). */
  env: Record<string, string | undefined>;
  url?: string;
  timeoutMs?: number;
}

export function createComfyPort(options: ComfyOptions): ComfyPort {
  const { root } = options;
  const comfy = new ComfyClient({ root, env: options.env, url: options.url, timeoutMs: options.timeoutMs });
  const configured = Boolean(options.url ?? options.env.RHEINGOLD_COMFY_URL);
  return {
    async status() {
      const health = await comfy.health();
      return {
        configured,
        ...(configured ? {} : { hint: "RHEINGOLD_COMFY_URL is not set: ComfyUI runs on a separate GPU machine; the user sets the address later" }),
        ...health,
        queue: health.ok ? await comfy.queueInfo() : undefined,
        workflowsDir: comfy.config.workflowsDir,
        jobsLog: comfy.config.jobsLog
      };
    },
    templates() {
      const { templates, errors } = listTemplates(comfy.config.workflowsDir);
      return {
        workflowsDir: comfy.config.workflowsDir,
        templates: templates.map(({ name, meta }) => ({
          name,
          kind: meta.kind,
          owners: meta.owners,
          example: meta.example ?? false,
          description: meta.description,
          requires: meta.requires ?? [],
          inputs: Object.fromEntries(Object.entries(meta.inputs).map(([key, input]) => [key, { type: input.type, required: input.required !== false, description: input.description }]))
        })),
        errors
      };
    },
    generate: (request) => submit(comfy, { ...request, root }),
    job: async (jobId) => (jobId ? collect(comfy, jobId) : { jobs: readJobs(comfy.config.jobsLog).slice(-20) }),
    cancel: (jobId) => cancelJob(comfy, jobId)
  };
}
