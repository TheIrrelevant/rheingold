/*
 * ---metadata---
 * type: test-helper
 * @description: Local mock of the ComfyUI HTTP API for tests (system_stats, prompt, queue, history, view, upload, interrupt). No real network.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export interface MockOptions {
  /** /system_stats answers 500. */
  failHealth?: boolean;
  /** Jobs end with an execution_error. */
  failJobs?: boolean;
  /** History polls a job stays pending, then running, before it finishes. Default 1 each. */
  pendingPolls?: number;
  runningPolls?: number;
  /** When set, every request must carry `Authorization: Bearer <token>`. */
  token?: string;
}

interface MockJob {
  id: string;
  workflow: Record<string, { class_type?: string; inputs?: Record<string, unknown> }>;
  polls: number;
  state: "pending" | "running" | "done" | "deleted";
}

export interface MockComfy {
  url: string;
  jobs: Map<string, MockJob>;
  requests: Array<{ method: string; path: string; auth?: string }>;
  interrupts: number;
  close(): Promise<void>;
}

/** Output key and extension per save node, as real nodes report them. */
const SAVES: Record<string, [string, string]> = {
  SaveImage: ["images", "png"],
  SaveAnimatedWEBP: ["images", "webp"],
  VHS_VideoCombine: ["gifs", "mp4"],
  SaveVideo: ["images", "mp4"],
  SaveGLB: ["3d", "glb"]
};

const body = (req: IncomingMessage) =>
  new Promise<Buffer>((done) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => done(Buffer.concat(chunks)));
  });

function history(job: MockJob, fail: boolean) {
  const outputs: Record<string, Record<string, unknown>> = {};
  for (const [node, spec] of Object.entries(job.workflow)) {
    const save = SAVES[spec.class_type ?? ""];
    if (save) outputs[node] = { [save[0]]: [{ filename: `mock_${node}_00001_.${save[1]}`, subfolder: "", type: "output" }] };
  }
  outputs.preview = { images: [{ filename: "preview.png", subfolder: "", type: "temp" }] };
  const end = fail ? ["execution_error", { timestamp: 1500, node_type: "KSampler", exception_message: "out of memory" }] : ["execution_success", { timestamp: 1500 }];
  return { prompt: [0, job.id, job.workflow], outputs: fail ? {} : outputs, status: { status_str: fail ? "error" : "success", completed: !fail, messages: [["execution_start", { timestamp: 1000 }], end] } };
}

/** Starts the mock on a free localhost port. */
export async function startMockComfy(options: MockOptions = {}): Promise<MockComfy> {
  const jobs = new Map<string, MockJob>();
  const mock = { jobs, requests: [] as MockComfy["requests"], interrupts: 0 } as MockComfy;
  let next = 0;
  const pendingPolls = options.pendingPolls ?? 1;
  const runningPolls = options.runningPolls ?? 1;
  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://mock");
    const auth = req.headers.authorization;
    mock.requests.push({ method: req.method ?? "GET", path: url.pathname, auth });
    const send = (status: number, data: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (options.token && auth !== `Bearer ${options.token}`) return send(401, { error: "unauthorized" });
    const raw = await body(req);
    const path = url.pathname;
    if (path === "/system_stats") {
      return options.failHealth ? send(500, { error: "boom" }) : send(200, { system: { comfyui_version: "0.3.mock" }, devices: [{ name: "mock-gpu", type: "cuda", vram_total: 8, vram_free: 4 }] });
    }
    if (path === "/prompt" && req.method === "POST") {
      const { prompt } = JSON.parse(raw.toString() || "{}");
      if (!prompt || typeof prompt !== "object") return send(400, { error: "no prompt", node_errors: {} });
      const id = `mock-${++next}`;
      jobs.set(id, { id, workflow: prompt, polls: 0, state: "pending" });
      return send(200, { prompt_id: id, number: next, node_errors: {} });
    }
    if (path.startsWith("/history/")) {
      const job = jobs.get(decodeURIComponent(path.slice("/history/".length)));
      if (!job || job.state === "deleted") return send(200, {});
      job.polls++;
      if (job.state !== "done") job.state = job.polls <= pendingPolls ? "pending" : job.polls <= pendingPolls + runningPolls ? "running" : "done";
      return send(200, job.state === "done" ? { [job.id]: history(job, !!options.failJobs) } : {});
    }
    if (path === "/queue" && req.method === "GET") {
      const rows = (state: string) => [...jobs.values()].filter((j) => j.state === state).map((j, i) => [i, j.id, j.workflow, {}, []]);
      return send(200, { queue_running: rows("running"), queue_pending: rows("pending") });
    }
    if (path === "/queue" && req.method === "POST") {
      for (const id of JSON.parse(raw.toString()).delete ?? []) {
        const job = jobs.get(id);
        if (job) job.state = "deleted";
      }
      return send(200, {});
    }
    if (path === "/interrupt" && req.method === "POST") {
      mock.interrupts++;
      return send(200, {});
    }
    if (path === "/upload/image" && req.method === "POST") {
      const name = /filename="([^"]+)"/.exec(raw.toString("latin1"))?.[1] ?? "upload.png";
      return send(200, { name, subfolder: "rheingold", type: "input" });
    }
    if (path === "/view") {
      res.writeHead(200, { "Content-Type": "application/octet-stream" });
      return res.end(`mock:${url.searchParams.get("filename")}`);
    }
    send(404, { error: "not found" });
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  server.unref(); // a test that fails before close() must not hang the run
  mock.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  mock.close = () =>
    new Promise((done) => {
      server.close(() => done());
      server.closeAllConnections();
    });
  return mock;
}
