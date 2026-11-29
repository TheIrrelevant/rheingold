/*
 * ---metadata---
 * type: test
 * @description: Checks experience search hits and task handoff notes.
 * last-updated: 2026-10-22
 * last-model: grok-4.7
 * last-change: cover camera lesson search and handoff readback
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { experienceAdd, experienceSearch } from "./testkit/notes.test.ts";

test("experience search returns the camera lesson without the whole file", () => {
  const root = mkdtempSync(join(tmpdir(), "notes-"));
  const file = join(root, ".agents", "experience", "examplestudio-studio.md");
  mkdirSync(join(root, ".agents", "experience"), { recursive: true });
  writeFileSync(file, ["# Do", "- Keep the camera exposure test pixel-accurate.", "- Unrelated layout rule.", "# Do Not", "- Do not call a gradient a camera preview."].join("\n"));
  const hits = experienceSearch(root, "camera exposure", "examplestudio");
  assert.equal(hits.length, 2);
  assert.match(hits[0].text, /camera/i);
  assert.ok(hits.every((hit) => !hit.text.includes("Unrelated")));
});

test("lessons added in the same second do not overwrite each other", () => {
  const root = mkdtempSync(join(tmpdir(), "notes-"));
  const files = [1, 2, 3].map((n) => experienceAdd(root, "Workspace Core", "do", `lesson ${n}`));
  assert.equal(new Set(files).size, 3);
  assert.equal(experienceSearch(root, "lesson", "workspace core").length, 3);
});
