/*
 * ---metadata---
 * type: test
 * @description: Job flow tests: owner check, local image upload, job log lines with hash and time zone, collect downloads into destDir once, cancel, failed jobs.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 * @depends: ./submit.ts, ./jobs.ts, ./mock-server.ts
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ComfyClient } from "./client.ts";
import { localTime, paramsHash, readJob } from "./jobs.ts";
import { startMockComfy } from "./mock-server.ts";
import { cancelJob, collect, submit } from "./submit.ts";

const EXAMPLES = fileURLToPath(new URL("../examples/workflows", import.meta.url));

async function setup(options = {}) {
  const mock = await startMockComfy(options);
  const root = mkdtempSync(join(tmpdir(), "comfy-submit-"));
  const client = new ComfyClient({ url: mock.url, env: {}, root, workflowsDir: EXAMPLES, jobsLog: "comfy/jobs.jsonl", timeoutMs: 2000 });
  return { mock, root, client, log: join(root, "comfy/jobs.jsonl") };
}

test("only an owner persona may submit, and the label must be clean", async () => {
  const { mock, client } = await setup();
  await assert.rejects(submit(client, { template: "image-txt2img", params: { prompt: "x" }, persona: "copywriter", label: "p1", destDir: "/tmp/x" }), /not an owner/);
  await assert.rejects(submit(client, { template: "image-txt2img", params: { prompt: "x" }, persona: "art-director", label: "P 1!", destDir: "/tmp/x" }), /Invalid label/);
  await assert.rejects(submit(client, { template: "image-txt2img", params: { bad: 1 }, persona: "art-director", label: "p1", destDir: "/tmp/x" }), /unknown param/);
  assert.equal(mock.jobs.size, 0);
  await mock.close();
});

test("submit queues and logs; collect downloads outputs once as <label>-NN", async () => {
  const { mock, root, client, log } = await setup({ pendingPolls: 0, runningPolls: 1 });
  const dest = join(root, "agency/assets");
  const params = { prompt: "brick arch", seed: 3 };
  const job = await submit(client, { template: "image-txt2img", params, persona: "art-director", label: "P03-hero", destDir: dest });
  assert.equal(job.label, "p03-hero");
  assert.equal(job.paramsHash, paramsHash({ seed: 3, prompt: "brick arch" }));
  assert.equal(mock.jobs.get(job.promptId)?.workflow["6"].inputs?.text, "brick arch");
  assert.equal((await collect(client, job.jobId)).status, "running");
  const done = await collect(client, job.jobId);
  assert.equal(done.status, "done");
  assert.deepEqual(done.outputs, [join(dest, "p03-hero-01.png")]);
  assert.equal(done.runMs, 500);
  assert.equal(typeof done.durationMs, "number");
  assert.deepEqual((await collect(client, job.jobId)).outputs, done.outputs);
  assert.equal(readFileSync(log, "utf8").trim().split("\n").length, 3);
  assert.equal(readJob(log, job.jobId)?.status, "done");
  assert.doesNotMatch(readFileSync(log, "utf8"), /token/i);
  await mock.close();
});

test("image params that name a workspace file are uploaded; outside files are refused", async () => {
  const { mock, root, client } = await setup();
  mkdirSync(join(root, "refs"));
  writeFileSync(join(root, "refs/frame.png"), "png");
  const job = await submit(client, { template: "video-img2vid", params: { image: "refs/frame.png" }, persona: "video-director", label: "p04-clip", destDir: root, root });
  assert.equal(mock.jobs.get(job.promptId)?.workflow["2"].inputs?.image, "rheingold/frame.png");
  const outside = join(mkdtempSync(join(tmpdir(), "comfy-out-")), "x.png");
  writeFileSync(outside, "png");
  await assert.rejects(submit(client, { template: "video-img2vid", params: { image: outside }, persona: "video-director", label: "p04-clip", destDir: root, root }), /outside the workspace/);
  await mock.close();
});

test("failed jobs are logged with the error; cancel marks the job cancelled", async () => {
  const failing = await setup({ failJobs: true, pendingPolls: 0, runningPolls: 0 });
  const job = await submit(failing.client, { template: "3d-img2mesh", params: { image: "server.png" }, persona: "architectural-designer", label: "p05-mesh", destDir: failing.root });
  const failed = await collect(failing.client, job.jobId);
  assert.equal(failed.status, "failed");
  assert.match(failed.error ?? "", /out of memory/);
  await failing.mock.close();
  const { mock, client, root } = await setup({ pendingPolls: 5 });
  const queued = await submit(client, { template: "image-txt2img", params: { prompt: "x" }, persona: "art-director", label: "p06", destDir: root });
  const { job: cancelled, result } = await cancelJob(client, queued.jobId);
  assert.equal(result, "deleted");
  assert.equal(cancelled.status, "cancelled");
  await mock.close();
});

test("localTime uses the given IANA zone", () => {
  const at = new Date("2026-11-26T12:00:00Z");
  assert.equal(localTime(at, "Europe/Berlin"), "2026-11-26 13:00:00");
  assert.equal(localTime(at, "UTC"), "2026-11-26 12:00:00");
});
