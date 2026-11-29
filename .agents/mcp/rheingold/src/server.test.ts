/*
 * ---metadata---
 * type: test
 * @description: Composition smoke for the MCP entry: spawns server.ts over stdio, sends initialize + tools/list and compares the tool names and input schema keys with the frozen F6 snapshot (dw_* only when the Example App repo resolves).
 * @depends: server.ts, plugins.ts, features/example-app.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: comfy_* tools in the snapshot (12f D3, ADR 0014); earlier: create (pilot step S1)
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** F6: core tool name -> [input property keys, required keys], both sorted. Changing this is a breaking contract change. */
const CORE: Record<string, [string[], string[]]> = {
  agency_brands: [[], []],
  agency_open: [["brand"], ["brand"]],
  calendar_read: [["days"], []],
  chess_comment: [["text"], ["text"]],
  chess_eval: [["depth"], []],
  chess_move: [["comment", "uci"], ["uci"]],
  chess_new: [["autoplay", "color", "elo"], []],
  chess_review: [["depth"], []],
  chess_state: [[], []],
  comfy_cancel: [["jobId"], ["jobId"]],
  comfy_generate: [["cost", "destination", "label", "params", "persona", "template"], ["destination", "label", "params", "persona", "template"]],
  comfy_job: [["jobId"], []],
  comfy_status: [[], []],
  comfy_templates: [[], []],
  experience_add: [["kind", "lesson", "project"], ["kind", "lesson", "project"]],
  experience_search: [["project", "query"], ["query"]],
  handoff_read: [["project"], ["project"]],
  handoff_write: [
    ["done", "links", "next", "notes", "project", "remaining", "run", "session", "task"],
    ["done", "next", "project", "remaining", "session", "task"]
  ],
  ideas_catalog: [[], []],
  money_catalog: [[], []],
  persona_select: [["personaId"], ["personaId"]],
  plan_calendar_sync: [[], []],
  session_begin: [["memoryLoaded", "model", "provider"], ["model", "provider"]],
  session_end: [["remaining"], ["remaining"]],
  spawn_agent: [["mode", "model", "parentSession", "persona", "task"], ["persona", "task"]],
  spawn_models: [[], []],
  spawn_resume: [["agentId", "message", "model"], ["agentId", "message"]],
  spawn_status: [[], []],
  tool_info: [["id"], []]
};

/** Example App tools: names only; their schemas belong to the Example App repo. */
const DW = ["dw_board", "dw_edit", "dw_export", "dw_live", "dw_view", "dw_wizard"];

type Tool = { name: string; inputSchema?: { properties?: Record<string, unknown>; required?: string[] } };

/** Starts server.ts, runs the MCP handshake and returns the tools/list result. */
function listTools(): Promise<Tool[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--experimental-strip-types", join(here, "server.ts")], {
      env: { ...process.env, RHEINGOLD_NO_CALENDAR: "1" },
      stdio: ["pipe", "pipe", "ignore"]
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("server did not answer tools/list within 20 s"));
    }, 20_000);
    let buffer = "";
    child.stdout.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      let cut = buffer.indexOf("\n");
      while (cut >= 0) {
        const line = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 1);
        cut = buffer.indexOf("\n");
        if (!line) continue;
        const message = JSON.parse(line) as { id?: number; result?: { tools?: Tool[] } };
        if (message.id === 1) {
          send({ jsonrpc: "2.0", method: "notifications/initialized" });
          send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
        } else if (message.id === 2) {
          clearTimeout(timer);
          child.kill();
          resolve(message.result?.tools ?? []);
        }
      }
    });
    child.on("error", reject);
    const send = (message: unknown) => child.stdin.write(`${JSON.stringify(message)}\n`);
    send({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "rheingold-smoke", version: "0" } }
    });
  });
}

test("tools/list matches the frozen F6 snapshot", async () => {
  const tools = await listTools();
  const names = tools.map((t) => t.name).sort();
  const core = names.filter((n) => !n.startsWith("dw_"));
  assert.deepEqual(core, Object.keys(CORE).sort());
  for (const tool of tools.filter((t) => !t.name.startsWith("dw_"))) {
    const keys = Object.keys(tool.inputSchema?.properties ?? {}).sort();
    const required = [...(tool.inputSchema?.required ?? [])].sort();
    assert.deepEqual([keys, required], CORE[tool.name], `schema of ${tool.name}`);
  }
  const dw = names.filter((n) => n.startsWith("dw_"));
  // Optional plugin: absent when the Example App repo does not resolve, complete when it does.
  assert.ok(dw.length === 0 || JSON.stringify(dw) === JSON.stringify(DW), `dw_* tools: ${dw.join(", ")}`);
});
