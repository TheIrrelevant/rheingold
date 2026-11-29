/*
 * ---metadata---
 * type: app-source
 * @description: ComfyUI feature contract (ADR 0014): the ComfyPort the tools call (implemented by external.ts over @rheingold/comfy) and the workspace check for a destination folder. Pure.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D3, from the public copy's comfy-tools.ts)
 */
import type { Paths } from "../../kernel/index.ts";

export type ParamValue = string | number | boolean;

export interface GenerateRequest {
  template: string;
  params: Record<string, ParamValue>;
  persona: string;
  label: string;
  /** Absolute folder inside the workspace (checked by insideRoot). */
  destDir: string;
  cost?: string;
}

/** What the comfy_* tools need. Every method may throw; the tools turn a throw into an error reply. */
export interface ComfyPort {
  /** Health (never throws), queue, folders, and whether the server address is configured. */
  status(): Promise<unknown>;
  templates(): unknown;
  generate(request: GenerateRequest): Promise<unknown>;
  /** One job (downloads its outputs once when done), or the latest jobs without an id. */
  job(jobId?: string): Promise<unknown>;
  cancel(jobId: string): Promise<unknown>;
}

/** A destination folder inside the workspace, as an absolute path; throws outside it. */
export function insideRoot(paths: Paths, folder: string): string {
  const full = paths.isAbsolute(folder) ? paths.resolve(folder) : paths.resolve(paths.root, folder);
  const rel = paths.relative(paths.root, full);
  if (rel === ".." || rel.startsWith(`..${paths.sep}`) || paths.isAbsolute(rel)) throw new Error(`Destination ${folder} is outside the workspace`);
  return full;
}
