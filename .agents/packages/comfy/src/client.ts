/*
 * ---metadata---
 * type: app-source
 * @description: ComfyClient over the ComfyUI HTTP API: health, queue info, upload, queue a prompt, status, outputs, download, cancel. Polling only, no WebSocket.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 * @depends: ./config.ts, ./outputs.ts
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve, sep } from "node:path";
import { resolveConfig, type ComfyConfig, type ConfigOptions } from "./config.ts";
import { historyError, historyRunMs, historyState, listOutputs, type ComfyOutput, type JobState } from "./outputs.ts";

export interface Health {
  ok: boolean;
  url: string;
  comfyVersion?: string;
  devices?: Array<{ name?: string; type?: string; vramTotal?: number; vramFree?: number }>;
  error?: string;
}

export interface QueueInfo {
  running: string[];
  pending: string[];
}

export interface JobStatus {
  promptId: string;
  state: JobState;
  /** Position in the pending queue (0 = next), only while queued. */
  position?: number;
  runMs?: number;
  error?: string;
}

type Json = Record<string, unknown>;

export class ComfyClient {
  readonly config: ComfyConfig;
  readonly clientId: string;

  /** Options are resolved with resolveConfig (relative folders against `root`, env fallbacks). */
  constructor(options: ConfigOptions = {}) {
    this.config = resolveConfig(options);
    this.clientId = randomUUID();
  }

  /** One request with timeout and the optional auth header. The token never appears in an error. */
  private async request(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.config.token) headers.set("Authorization", `Bearer ${this.config.token}`);
    let response: Response;
    try {
      response = await fetch(`${this.config.url}${path}`, { ...init, headers, signal: AbortSignal.timeout(this.config.timeoutMs) });
    } catch (error) {
      const reason = error instanceof Error ? (error.name === "TimeoutError" ? `timeout after ${this.config.timeoutMs} ms` : error.message) : String(error);
      throw new Error(`ComfyUI ${this.config.url}${path.split("?")[0]} unreachable: ${reason}`);
    }
    if (!response.ok) {
      const body = (await response.text().catch(() => "")).slice(0, 500);
      throw new Error(`ComfyUI ${path.split("?")[0]} answered ${response.status}: ${body}`);
    }
    return response;
  }

  private async json<T = Json>(path: string, init?: RequestInit): Promise<T> {
    return (await (await this.request(path, init)).json()) as T;
  }

  private post(path: string, body: unknown): Promise<Response> {
    return this.request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }

  /** GET /system_stats. Never throws: a down server is `ok: false` with the reason. */
  async health(): Promise<Health> {
    try {
      const stats = await this.json<{ system?: { comfyui_version?: string }; devices?: Array<Json> }>("/system_stats");
      return {
        ok: true,
        url: this.config.url,
        comfyVersion: stats.system?.comfyui_version,
        devices: (stats.devices ?? []).map((d) => ({ name: d.name as string, type: d.type as string, vramTotal: d.vram_total as number, vramFree: d.vram_free as number }))
      };
    } catch (error) {
      return { ok: false, url: this.config.url, error: error instanceof Error ? error.message : String(error) };
    }
  }

  /** GET /queue: prompt ids running and pending. */
  async queueInfo(): Promise<QueueInfo> {
    const queue = await this.json<{ queue_running?: unknown[][]; queue_pending?: unknown[][] }>("/queue");
    const ids = (rows: unknown[][] = []) => rows.map((row) => String(row[1]));
    return { running: ids(queue.queue_running), pending: ids(queue.queue_pending) };
  }

  /** POST /upload/image (multipart). Returns the name to put into a LoadImage input. */
  async upload(file: string, subfolder = "rheingold"): Promise<string> {
    const form = new FormData();
    form.append("image", new Blob([readFileSync(file)]), basename(file));
    form.append("subfolder", subfolder);
    form.append("overwrite", "true");
    const saved = await this.json<{ name: string; subfolder?: string }>("/upload/image", { method: "POST", body: form });
    return saved.subfolder ? `${saved.subfolder}/${saved.name}` : saved.name;
  }

  /** POST /prompt. Returns the prompt id; node errors from the server become one error. */
  async queue(workflow: Json, clientId = this.clientId): Promise<string> {
    const answer = (await (await this.post("/prompt", { prompt: workflow, client_id: clientId })).json()) as { prompt_id?: string; node_errors?: Json };
    if (!answer.prompt_id) throw new Error(`ComfyUI did not queue the workflow: ${JSON.stringify(answer.node_errors ?? answer).slice(0, 500)}`);
    return answer.prompt_id;
  }

  private async entry(promptId: string) {
    const history = await this.json<Record<string, Parameters<typeof listOutputs>[0]>>(`/history/${encodeURIComponent(promptId)}`);
    return history[promptId];
  }

  /** GET /history/{id}, then GET /queue while the job has no history yet. */
  async status(promptId: string): Promise<JobStatus> {
    const entry = await this.entry(promptId);
    const state = historyState(entry);
    if (state) return { promptId, state, runMs: historyRunMs(entry), error: historyError(entry) };
    const queue = await this.queueInfo();
    if (queue.running.includes(promptId)) return { promptId, state: "running" };
    const position = queue.pending.indexOf(promptId);
    return position >= 0 ? { promptId, state: "queued", position } : { promptId, state: "unknown" };
  }

  /** Output files of a finished job (empty while it runs). */
  async outputs(promptId: string): Promise<ComfyOutput[]> {
    return listOutputs(await this.entry(promptId));
  }

  /** GET /view for one output into destDir. `name` overrides the file name (extension kept). Never overwrites. */
  async download(output: ComfyOutput, destDir: string, name?: string): Promise<string> {
    const query = new URLSearchParams({ filename: output.filename, subfolder: output.subfolder, type: output.type });
    const bytes = Buffer.from(await (await this.request(`/view?${query}`)).arrayBuffer());
    const ext = extname(basename(output.filename));
    const stem = basename(name ?? basename(output.filename, ext)).replace(/[^A-Za-z0-9._-]/g, "_");
    const dir = resolve(destDir);
    mkdirSync(dir, { recursive: true });
    let target = join(dir, `${stem}${ext}`);
    for (let n = 2; existsSync(target); n++) target = join(dir, `${stem}-${n}${ext}`);
    if (!target.startsWith(dir + sep)) throw new Error(`Refusing to write outside ${dir}`);
    writeFileSync(target, bytes);
    return target;
  }

  /** Waits until the job is done or failed, polling every `intervalMs`. */
  async wait(promptId: string, intervalMs = 1000, maxMs = 10 * 60 * 1000): Promise<JobStatus> {
    const until = Date.now() + maxMs;
    for (;;) {
      const status = await this.status(promptId);
      if (status.state === "done" || status.state === "failed") return status;
      if (Date.now() > until) return status;
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }

  /** Pending: POST /queue delete. Running: POST /interrupt, only when the running job is this one. */
  async cancel(promptId: string): Promise<"deleted" | "interrupted" | "not-active"> {
    const queue = await this.queueInfo();
    if (queue.pending.includes(promptId)) {
      await this.post("/queue", { delete: [promptId] });
      return "deleted";
    }
    if (queue.running.includes(promptId)) {
      await this.post("/interrupt", { prompt_id: promptId });
      return "interrupted";
    }
    return "not-active";
  }
}
