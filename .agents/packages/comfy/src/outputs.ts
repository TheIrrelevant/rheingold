/*
 * ---metadata---
 * type: app-source
 * @description: Reads a ComfyUI /history entry: job state, server run time, and every output file (images, gifs, videos, 3D) classified by extension.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */

export type OutputKind = "image" | "video" | "3d" | "other";

export interface ComfyOutput {
  /** Node id that produced the file. */
  node: string;
  /** Key under the node's outputs, such as images, gifs, videos or 3d. */
  key: string;
  filename: string;
  subfolder: string;
  /** ComfyUI folder type: output, temp or input. */
  type: string;
  kind: OutputKind;
}

export type JobState = "queued" | "running" | "done" | "failed" | "unknown";

const EXT: Record<string, OutputKind> = {
  png: "image", jpg: "image", jpeg: "image", webp: "image", bmp: "image", tif: "image", tiff: "image",
  gif: "video", mp4: "video", webm: "video", mov: "video", mkv: "video",
  glb: "3d", gltf: "3d", obj: "3d", fbx: "3d", ply: "3d", stl: "3d", usdz: "3d"
};

export function kindOf(filename: string): OutputKind {
  const ext = filename.split(".").at(-1)?.toLowerCase() ?? "";
  return EXT[ext] ?? "other";
}

type Entry = { outputs?: Record<string, Record<string, unknown>>; status?: { status_str?: string; completed?: boolean; messages?: unknown[] } };

/**
 * Every file the job wrote. Output keys differ by node (SaveImage: images, video nodes: gifs or videos, 3D nodes: 3d or mesh),
 * so every array whose entries carry a filename counts. Temp previews are skipped unless `includeTemp`.
 */
export function listOutputs(entry: Entry | undefined, includeTemp = false): ComfyOutput[] {
  const found: ComfyOutput[] = [];
  for (const [node, outputs] of Object.entries(entry?.outputs ?? {})) {
    for (const [key, value] of Object.entries(outputs ?? {})) {
      if (!Array.isArray(value)) continue;
      for (const item of value) {
        if (!item || typeof item !== "object" || typeof (item as { filename?: unknown }).filename !== "string") continue;
        const file = item as { filename: string; subfolder?: string; type?: string };
        const type = file.type ?? "output";
        if (type === "temp" && !includeTemp) continue;
        found.push({ node, key, filename: file.filename, subfolder: file.subfolder ?? "", type, kind: kindOf(file.filename) });
      }
    }
  }
  return found;
}

/** Final state from a history entry, or undefined when the entry does not exist yet. */
export function historyState(entry: Entry | undefined): JobState | undefined {
  if (!entry) return undefined;
  const status = entry.status?.status_str;
  if (status === "error") return "failed";
  if (status === "success" || entry.status?.completed) return "done";
  return "running";
}

/** Error text from the history messages (execution_error), if any. */
export function historyError(entry: Entry | undefined): string | undefined {
  for (const message of entry?.status?.messages ?? []) {
    if (Array.isArray(message) && message[0] === "execution_error") {
      const body = (message[1] ?? {}) as { exception_message?: string; node_type?: string };
      return `${body.node_type ?? "node"}: ${body.exception_message ?? "execution error"}`.trim();
    }
  }
  return undefined;
}

/** Server run time in ms from the execution_start and execution_success/error timestamps. */
export function historyRunMs(entry: Entry | undefined): number | undefined {
  let start: number | undefined;
  let end: number | undefined;
  for (const message of entry?.status?.messages ?? []) {
    if (!Array.isArray(message)) continue;
    const at = (message[1] as { timestamp?: number } | undefined)?.timestamp;
    if (typeof at !== "number") continue;
    if (message[0] === "execution_start") start = at;
    if (message[0] === "execution_success" || message[0] === "execution_error") end = at;
  }
  return start !== undefined && end !== undefined ? end - start : undefined;
}
