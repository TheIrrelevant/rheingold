/*
 * ---metadata---
 * type: test
 * @description: Handoff use cases on the in-memory Fs and a fixed clock: note text with status, progress and linked files, missing links, read fallback, open list newest first.
 * @depends: features/handoff/index.ts, infra/fakes.ts, infra/paths.ts, infra/clock.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fixedClock } from "../../infra/clock.ts";
import { memoryFs } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import { createHandoffStore, listOpenHandoffs, readHandoff, writeHandoff } from "./index.ts";

const note = { project: "Example App", session: "s1", task: "Ship it", done: ["a"], remaining: ["b"], next: "Do b" };

test("write renders the note, marks missing links and replaces the old note", () => {
  const fs = memoryFs({ "/ws/plan.md": "x" });
  const store = createHandoffStore(fs, createPaths("/ws"));
  const out = writeHandoff(store, fixedClock(new Date("2026-11-29T10:00:00.000Z")), { ...note, links: ["plan.md", "gone.md"] });
  assert.deepEqual(out, { file: ".agents/handoff/example-app.md", missingLinks: ["gone.md"] });
  const text = fs.read("/ws/.agents/handoff/example-app.md") ?? "";
  assert.match(text, /^---\ntype: handoff\n/);
  assert.match(text, /updated: 2026-11-29T10:00:00.000Z\nstatus: open\nprogress: 1\/2/);
  assert.match(text, /- \[plan.md\]\(..\/..\/plan.md\)\n- \[gone.md\]\(..\/..\/gone.md\) \(missing\)/);
  writeHandoff(store, fixedClock(new Date("2026-11-30T10:00:00.000Z")), { ...note, done: ["a", "b"], remaining: [] });
  assert.match(fs.read("/ws/.agents/handoff/example-app.md") ?? "", /status: done\nprogress: 2\/2/);
});

test("read falls back to a note text; open handoffs are sorted newest first", () => {
  const fs = memoryFs();
  const store = createHandoffStore(fs, createPaths("/ws"));
  assert.deepEqual(readHandoff(store, "None"), { file: "", text: "No handoff note for None." });
  assert.deepEqual(listOpenHandoffs(store), []);
  writeHandoff(store, fixedClock(new Date("2026-11-01T00:00:00.000Z")), { ...note, project: "Old" });
  writeHandoff(store, fixedClock(new Date("2026-11-20T00:00:00.000Z")), { ...note, project: "New" });
  writeHandoff(store, fixedClock(new Date("2026-11-25T00:00:00.000Z")), { ...note, project: "Closed", remaining: [] });
  assert.deepEqual(listOpenHandoffs(store).map((h) => h.project), ["New", "Old"]);
  assert.equal(readHandoff(store, "old").file, ".agents/handoff/old.md");
});
