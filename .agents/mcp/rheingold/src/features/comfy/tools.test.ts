/*
 * ---metadata---
 * type: test
 * @description: ComfyUI plugin end to end over MCP (12f D3, ADR 0014, from the public copy's comfy-tools.test.ts): five tools, status and templates against the mock ComfyUI server, an unconfigured address, owner and destination refusals, generate -> job -> outputs, cancel.
 * @depends: features/comfy/index.ts, infra/paths.ts, @rheingold/comfy/testing
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D3)
 */
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { startMockComfy, type MockOptions } from "@rheingold/comfy/testing";
import { createPaths } from "../../infra/paths.ts";
import { createComfyPort, registerComfyTools } from "./index.ts";

const EXAMPLES = fileURLToPath(new URL("../../../../../packages/comfy/examples/workflows", import.meta.url));

async function connect(options: MockOptions = {}) {
  const mock = await startMockComfy(options);
  const root = mkdtempSync(join(tmpdir(), "comfy-tools-"));
  cpSync(EXAMPLES, join(root, "comfy/workflows"), { recursive: true });
  const server = new McpServer({ name: "test", version: "0.0.0" });
  registerComfyTools(server, { comfy: createComfyPort({ root, env: {}, url: mock.url, timeoutMs: 2000 }), paths: createPaths(root, "/home/u"), userName: "the user" });
  const client = new Client({ name: "test-client", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = (await client.callTool({ name, arguments: args })) as { content: Array<{ text: string }>; isError?: boolean };
    return { body: JSON.parse(result.content[0].text), isError: !!result.isError };
  };
  const names = async () => (await client.listTools()).tools.map((tool) => tool.name).sort();
  return { mock, root, call, names, close: async () => { await client.close(); await mock.close(); } };
}

test("without RHEINGOLD_COMFY_URL the status says not configured and does not throw", async () => {
  const root = mkdtempSync(join(tmpdir(), "comfy-none-"));
  const port = createComfyPort({ root, env: {}, timeoutMs: 300 });
  const status = (await port.status()) as { configured: boolean; ok: boolean; hint?: string };
  assert.equal(status.configured, false);
  assert.match(status.hint ?? "", /RHEINGOLD_COMFY_URL/);
});

test("the five comfy tools are registered; status and templates read the server and the folder", async () => {
  const t = await connect();
  assert.deepEqual(await t.names(), ["comfy_cancel", "comfy_generate", "comfy_job", "comfy_status", "comfy_templates"]);
  const { body: status } = await t.call("comfy_status");
  assert.equal(status.ok, true);
  assert.deepEqual(status.queue, { running: [], pending: [] });
  const { body: list } = await t.call("comfy_templates");
  assert.deepEqual(list.templates.map((x: { name: string; kind: string }) => `${x.name}:${x.kind}`), ["3d-img2mesh:3d", "image-txt2img:image", "video-img2vid:video"]);
  assert.deepEqual(list.templates[1].inputs.prompt, { type: "string", required: true, description: "Positive prompt." });
  await t.close();
});

test("comfy_status reports a down server without throwing", async () => {
  const t = await connect({ failHealth: true });
  const { body, isError } = await t.call("comfy_status");
  assert.equal(isError, false);
  assert.equal(body.ok, false);
  await t.close();
});

test("comfy_generate refuses non-owner personas and destinations outside the workspace", async () => {
  const t = await connect();
  const base = { template: "image-txt2img", params: { prompt: "arch" }, label: "p03-hero", destination: "assets" };
  const other = await t.call("comfy_generate", { ...base, persona: "copywriter" });
  assert.equal(other.isError, true);
  assert.match(other.body.error, /not an owner/);
  const outside = await t.call("comfy_generate", { ...base, persona: "art-director", destination: "../elsewhere" });
  assert.match(outside.body.error, /outside the workspace/);
  assert.equal(t.mock.jobs.size, 0);
  await t.close();
});

test("generate, poll comfy_job to done, outputs land in the destination; comfy_job lists jobs", async () => {
  const t = await connect({ pendingPolls: 0, runningPolls: 1 });
  const { body: job } = await t.call("comfy_generate", { template: "image-txt2img", params: { prompt: "arch", seed: 5 }, persona: "art-director", label: "p03-hero", destination: "agency/assets" });
  assert.equal(job.status, "queued");
  assert.equal((await t.call("comfy_job", { jobId: job.jobId })).body.status, "running");
  const { body: done } = await t.call("comfy_job", { jobId: job.jobId });
  assert.equal(done.status, "done");
  assert.deepEqual(done.outputs, [join(t.root, "agency/assets/p03-hero-01.png")]);
  assert.ok(existsSync(done.outputs[0]));
  assert.equal((await t.call("comfy_job")).body.jobs.length, 1);
  await t.close();
});

test("comfy_cancel removes a pending job", async () => {
  const t = await connect({ pendingPolls: 5 });
  const { body: job } = await t.call("comfy_generate", { template: "image-txt2img", params: { prompt: "arch" }, persona: "art-director", label: "p04", destination: "assets" });
  const { body } = await t.call("comfy_cancel", { jobId: job.jobId });
  assert.equal(body.result, "deleted");
  assert.equal(body.job.status, "cancelled");
  assert.match((await t.call("comfy_job", { jobId: "job-missing" })).body.error, /No job/);
  await t.close();
});
