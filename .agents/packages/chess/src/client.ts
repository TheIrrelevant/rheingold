/*
 * ---metadata---
 * type: app-source
 * @description: Client for MCP tools: makes sure the standalone board server runs (detached), then calls its JSON API.
 * @depends: src/main.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PKG = join(dirname(fileURLToPath(import.meta.url)), "..");

export class ChessClient {
  readonly url: string;
  private port: number;

  constructor(port = Number(process.env.CHESS_PORT ?? 4747)) {
    this.port = port;
    this.url = `http://localhost:${port}`;
  }

  async healthy(): Promise<boolean> {
    try {
      const r = await fetch(`${this.url}/api/health`, { signal: AbortSignal.timeout(800) });
      return r.ok && (await r.json()).app === "raul-chess";
    } catch {
      return false;
    }
  }

  /** Start the server as a detached process when it is not running. Returns its pid when started here. */
  async ensure(): Promise<number | null> {
    if (await this.healthy()) return null;
    const child = spawn(process.execPath, ["--experimental-strip-types", join(PKG, "src", "main.ts")], {
      cwd: PKG,
      env: { ...process.env, CHESS_PORT: String(this.port) },
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 150));
      if (await this.healthy()) return child.pid ?? null;
    }
    throw new Error(`chess server did not start on port ${this.port}`);
  }

  private async call(path: string, init?: { method: string; body?: unknown }) {
    await this.ensure();
    const r = await fetch(`${this.url}${path}`, {
      method: init?.method ?? "GET",
      headers: { "content-type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const data = await r.json();
    if (!r.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${r.status}`);
    return data;
  }

  newGame(body: { color?: string; elo?: number; autoplay?: boolean }) {
    return this.call("/api/new", { method: "POST", body });
  }
  state() {
    return this.call("/api/state");
  }
  move(uci: string, comment?: string) {
    return this.call("/api/raul/move", { method: "POST", body: { uci, comment } });
  }
  comment(text: string) {
    return this.call("/api/raul/comment", { method: "POST", body: { text } });
  }
  evaluate(depth?: number) {
    return this.call(`/api/eval${depth ? `?depth=${depth}` : ""}`);
  }
  review(depth?: number) {
    return this.call(`/api/review${depth ? `?depth=${depth}` : ""}`);
  }
}
