/*
 * ---metadata---
 * type: test
 * @description: Template tests: the shipped examples load, render patches the named inputs, unknown or missing or mistyped params and broken metas are errors.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 * @depends: ./templates.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { listTemplates, loadTemplate, render } from "./templates.ts";

const EXAMPLES = fileURLToPath(new URL("../examples/workflows", import.meta.url));

test("the three shipped examples load with kind, owners and the example flag", () => {
  const { templates, errors } = listTemplates(EXAMPLES);
  assert.deepEqual(errors, []);
  assert.deepEqual(templates.map((t) => [t.name, t.meta.kind, t.meta.owners[0], t.meta.example]), [
    ["3d-img2mesh", "3d", "architectural-designer", true],
    ["image-txt2img", "image", "art-director", true],
    ["video-img2vid", "video", "video-director", true]
  ]);
});

test("render patches node inputs and leaves the template untouched", () => {
  const template = loadTemplate(EXAMPLES, "image-txt2img");
  const flow = render(template, { prompt: "brick arch", seed: "7", width: 832 });
  assert.equal(flow["6"].inputs?.text, "brick arch");
  assert.equal(flow["3"].inputs?.seed, 7);
  assert.equal(flow["5"].inputs?.width, 832);
  assert.equal(template.workflow["6"].inputs?.text, "a quiet concrete pavilion at dusk");
});

test("unknown, missing and mistyped params are errors", () => {
  const template = loadTemplate(EXAMPLES, "image-txt2img");
  assert.throws(() => render(template, { prompt: "x", style: "noir" }), /unknown param "style"/);
  assert.throws(() => render(template, { seed: 1 }), /missing param "prompt"/);
  assert.throws(() => render(template, { prompt: "x", seed: 1.5 }), /seed must be an integer/);
  assert.throws(() => render(template, { prompt: "" }), /non-empty string/);
});

test("bad names and metas that do not match the workflow are rejected", () => {
  assert.throws(() => loadTemplate(EXAMPLES, "../secret"), /Invalid template name/);
  assert.throws(() => loadTemplate(EXAMPLES, "nope"), /not found/);
  const dir = mkdtempSync(join(tmpdir(), "comfy-tpl-"));
  writeFileSync(join(dir, "bad.json"), JSON.stringify({ "1": { class_type: "X", inputs: { a: 1 } } }));
  writeFileSync(join(dir, "bad.meta.json"), JSON.stringify({ kind: "audio", owners: [], inputs: { p: { target: "2.inputs.a", type: "string" }, q: { target: "1.inputs.b", type: "string" } } }));
  assert.throws(() => loadTemplate(dir, "bad"), /kind must be.*owners must.*node 2 not in workflow.*node 1 has no input b/);
  assert.match(listTemplates(dir).errors[0], /Template bad/);
});
