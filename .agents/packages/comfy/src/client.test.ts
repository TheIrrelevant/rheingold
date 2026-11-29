/*
 * ---metadata---
 * type: test
 * @description: ComfyClient against the local mock: health ok and failure, auth header, queue, poll to completion, outputs, download, upload, cancel.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 * @depends: ./client.ts, ./mock-server.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ComfyClient } from "./client.ts";
import { startMockComfy } from "./mock-server.ts";

const tmp = () => mkdtempSync(join(tmpdir(), "comfy-client-"));
const clientFor = (url: string, token?: string) => new ComfyClient({ url, token, env: {}, root: tmp(), timeoutMs: 2000 });
const FLOW = { "8": { class_type: "VAEDecode", inputs: {} }, "9": { class_type: "SaveImage", inputs: {} }, "10": { class_type: "SaveGLB", inputs: {} } };

test("health reports the server, and a failing or missing server as ok: false", async () => {
  const mock = await startMockComfy();
  assert.deepEqual((await clientFor(mock.url).health()).comfyVersion, "0.3.mock");
  await mock.close();
  const down = await startMockComfy({ failHealth: true });
  const bad = await clientFor(down.url).health();
  assert.equal(bad.ok, false);
  assert.match(bad.error ?? "", /answered 500/);
  await down.close();
  const gone = await clientFor(down.url).health();
  assert.match(gone.error ?? "", /unreachable/);
});

test("the token goes only into the Authorization header", async () => {
  const mock = await startMockComfy({ token: "s3cret" });
  assert.equal((await clientFor(mock.url, "s3cret").health()).ok, true);
  assert.equal(mock.requests[0].auth, "Bearer s3cret");
  const denied = await clientFor(mock.url, "wrong").health();
  assert.equal(denied.ok, false);
  assert.doesNotMatch(denied.error ?? "", /s3cret|wrong/);
  await mock.close();
});

test("queue, poll queued -> running -> done, list outputs and download them", async () => {
  const mock = await startMockComfy({ pendingPolls: 1, runningPolls: 1 });
  const client = clientFor(mock.url);
  const id = await client.queue(FLOW);
  assert.equal((await client.status(id)).state, "queued");
  assert.equal((await client.status(id)).state, "running");
  const done = await client.wait(id, 5);
  assert.equal(done.state, "done");
  assert.equal(done.runMs, 500);
  const outputs = await client.outputs(id);
  assert.deepEqual(outputs.map((o) => [o.node, o.key, o.kind]), [["9", "images", "image"], ["10", "3d", "3d"]]);
  const dir = tmp();
  const first = await client.download(outputs[0], dir, "p03-hero-01");
  const again = await client.download(outputs[0], dir, "p03-hero-01");
  assert.equal(first, join(dir, "p03-hero-01.png"));
  assert.equal(again, join(dir, "p03-hero-01-2.png"));
  assert.equal(readFileSync(first, "utf8"), "mock:mock_9_00001_.png");
  await mock.close();
});

test("download keeps server file names inside destDir", async () => {
  const mock = await startMockComfy();
  const dir = tmp();
  const path = await clientFor(mock.url).download({ node: "1", key: "images", filename: "../../evil.png", subfolder: "", type: "output", kind: "image" }, dir);
  assert.equal(path, join(dir, "evil.png"));
  await mock.close();
});

test("failed jobs report the node error; upload returns the server name", async () => {
  const mock = await startMockComfy({ failJobs: true, pendingPolls: 0, runningPolls: 0 });
  const client = clientFor(mock.url);
  const status = await client.status(await client.queue(FLOW));
  assert.equal(status.state, "failed");
  assert.match(status.error ?? "", /KSampler: out of memory/);
  const file = join(tmp(), "ref.png");
  writeFileSync(file, "png");
  assert.equal(await client.upload(file), "rheingold/ref.png");
  await mock.close();
});

test("cancel deletes a pending job and interrupts only a running one", async () => {
  const mock = await startMockComfy({ pendingPolls: 1, runningPolls: 5 });
  const client = clientFor(mock.url);
  const pending = await client.queue(FLOW);
  assert.equal(await client.cancel(pending), "deleted");
  assert.equal(mock.jobs.get(pending)?.state, "deleted");
  const running = await client.queue(FLOW);
  await client.status(running);
  await client.status(running);
  assert.equal(await client.cancel(running), "interrupted");
  assert.equal(await client.cancel("other"), "not-active");
  assert.equal(mock.interrupts, 1);
  await mock.close();
});
