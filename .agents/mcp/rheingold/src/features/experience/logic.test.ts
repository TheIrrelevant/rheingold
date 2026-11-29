/*
 * ---metadata---
 * type: test
 * @description: Experience use cases on the in-memory Fs and a fixed clock: project-first search with Do / Do Not kinds, entry files that never overwrite, entry text.
 * @depends: features/experience/index.ts, infra/fakes.ts, infra/paths.ts, infra/clock.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fixedClock } from "../../infra/clock.ts";
import { memoryFs } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import { addExperience, createExperienceStore, searchExperience } from "./index.ts";

const clock = fixedClock(new Date("2026-11-29T10:20:30.456Z"));
const lessons = ["# Do", "- Keep the camera exposure test.", "- Unrelated layout rule.", "# Do Not", "- Do not call a gradient a camera preview."].join("\n");

test("search ranks project lessons and keeps the Do / Do Not kind", () => {
  const fs = memoryFs({ "/ws/.agents/experience/examplestudio-studio.md": lessons, "/ws/.agents/experience/other.md": "- camera elsewhere\n" });
  const store = createExperienceStore(fs, createPaths("/ws"));
  const hits = searchExperience(store, "camera exposure", "examplestudio studio");
  assert.deepEqual(hits.map((h) => [h.file, h.kind]), [
    [".agents/experience/examplestudio-studio.md", "do"],
    [".agents/experience/examplestudio-studio.md", "do-not"]
  ]);
  assert.deepEqual(searchExperience(store, "an", ""), []);
});

test("add writes one entry per lesson, never overwriting", () => {
  const fs = memoryFs();
  const store = createExperienceStore(fs, createPaths("/ws"));
  const files = [1, 2, 3].map((n) => addExperience(store, clock, "Workspace Core", "do-not", ` lesson ${n} `));
  assert.deepEqual(files, [
    ".agents/experience/entries/workspace-core/20261129T102030Z.md",
    ".agents/experience/entries/workspace-core/20261129T102030Z-2.md",
    ".agents/experience/entries/workspace-core/20261129T102030Z-3.md"
  ]);
  assert.equal(
    fs.read("/ws/.agents/experience/entries/workspace-core/20261129T102030Z.md"),
    "---\ntype: experience-entry\ndescription: do-not lesson for Workspace Core.\nlast-updated: 2026-11-29\n---\n\n# Do Not\n\n- lesson 1\n"
  );
  assert.throws(() => addExperience(store, clock, "  ", "do", "x"), /project name is required/);
});
