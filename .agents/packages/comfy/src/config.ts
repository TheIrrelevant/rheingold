/*
 * ---metadata---
 * type: app-source
 * @description: Connector config for @rheingold/comfy: server URL, optional auth token, timeouts, workflow folder and jobs log, from explicit options or env.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { isAbsolute, resolve } from "node:path";

export const DEFAULT_URL = "http://127.0.0.1:8188";
export const DEFAULT_WORKFLOWS = "comfy/workflows";
export const DEFAULT_JOBS_LOG = "comfy/jobs.jsonl";

export interface ComfyConfig {
  /** Base URL of the ComfyUI server, without a trailing slash. */
  url: string;
  /** Sent as `Authorization: Bearer <token>` when set. Comes from env only; never written to a file or a message. */
  token?: string;
  /** Timeout of one HTTP request in ms. */
  timeoutMs: number;
  /** Absolute folder with `<name>.json` workflows and `<name>.meta.json` sidecars. */
  workflowsDir: string;
  /** Absolute path of the JSON lines job log. */
  jobsLog: string;
}

export interface ConfigOptions {
  url?: string;
  token?: string;
  timeoutMs?: number;
  workflowsDir?: string;
  jobsLog?: string;
  /** Workspace root that relative folders resolve against. Default: the current directory. */
  root?: string;
  /** Env to read; default process.env. Tests pass {} so nothing leaks in. */
  env?: Record<string, string | undefined>;
}

const abs = (root: string, path: string) => (isAbsolute(path) ? path : resolve(root, path));

/**
 * Resolves the config. Explicit options win over env:
 * RHEINGOLD_COMFY_URL, RHEINGOLD_COMFY_TOKEN, RHEINGOLD_COMFY_TIMEOUT_MS, RHEINGOLD_COMFY_WORKFLOWS, RHEINGOLD_COMFY_JOBS.
 */
export function resolveConfig(options: ConfigOptions = {}): ComfyConfig {
  const env = options.env ?? process.env;
  const root = options.root ?? process.cwd();
  const url = (options.url ?? env.RHEINGOLD_COMFY_URL ?? DEFAULT_URL).replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(url)) {
    throw new Error(`ComfyUI URL must start with http:// or https://, got "${url}"`);
  }
  const timeout = Number(options.timeoutMs ?? env.RHEINGOLD_COMFY_TIMEOUT_MS ?? 30000);
  return {
    url,
    token: options.token ?? (env.RHEINGOLD_COMFY_TOKEN || undefined),
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 30000,
    workflowsDir: abs(root, options.workflowsDir ?? env.RHEINGOLD_COMFY_WORKFLOWS ?? DEFAULT_WORKFLOWS),
    jobsLog: abs(root, options.jobsLog ?? env.RHEINGOLD_COMFY_JOBS ?? DEFAULT_JOBS_LOG)
  };
}
