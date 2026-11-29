/*
 * ---metadata---
 * type: test
 * @description: Arch-check notes on fakes (12d-4): only .ts writes in Profile B or C packages are recorded, the next prompt reports the findings of those files only and clears the list, nothing is said without findings, long lists are cut.
 * @depends: features/arch/logic.ts, features/session/store.ts, infra/fakes.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Profile C counts (close-out C1); earlier: create (12d-4)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryTempStore } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import { createSessionStore } from "../session/index.ts";
import { checkedPackage, recordTouch, touchedNotes, type ArchFinding } from "./logic.ts";

const paths = createPaths("/ws", "/home/u");
const files: Record<string, string> = { "/ws/.agents/mcp/b/AGENTS.md": "---\nprofile: B\n---\n", "/ws/.agents/packages/c/AGENTS.md": "---\nprofile: C\n---\n", "/ws/.agents/packages/a/AGENTS.md": "---\nprofile: A\n---\n" };
const tree = { exists: (p: string) => p in files, read: (p: string) => files[p], hasCommits: () => true };
const finding = (file: string, rule = "layer"): ArchFinding => ({ level: "error", rule, file, message: `${file} breaks ${rule}` });

test("the nearest AGENTS.md decides the package, profiles B and C count", () => {
  assert.equal(checkedPackage(paths, tree, "/ws/.agents/mcp/b/src/x/a.ts"), "/ws/.agents/mcp/b");
  assert.equal(checkedPackage(paths, tree, "/ws/.agents/packages/c/src/a.ts"), "/ws/.agents/packages/c");
  assert.equal(checkedPackage(paths, tree, "/ws/.agents/packages/a/src/a.ts"), undefined);
  assert.equal(checkedPackage(paths, tree, "/ws/GITHUB/z/src/a.ts"), undefined);
  assert.equal(checkedPackage(paths, tree, "/ws/.agents/mcp/b/node_modules/q/a.ts"), undefined);
  assert.equal(checkedPackage(paths, tree, "/elsewhere/a.ts"), undefined);
});

test("the next prompt reports the touched files' findings once", () => {
  const session = createSessionStore(memoryTempStore());
  let checked = 0;
  const checker = { findings: () => (checked++, [finding("src/a.ts"), finding("src/other.ts")]) };
  recordTouch(session, paths, tree, "s", "/ws/.agents/mcp/b/src/a.ts");
  recordTouch(session, paths, tree, "s", "/ws/.agents/mcp/b/src/a.ts");
  recordTouch(session, paths, tree, "s", "/ws/.agents/mcp/b/README.md");
  recordTouch(session, paths, tree, "s", "/ws/.agents/packages/a/src/a.ts");
  assert.deepEqual(session.read("s").archTouched, ["/ws/.agents/mcp/b/src/a.ts"]);
  const note = touchedNotes(session, paths, tree, checker, "s") ?? "";
  assert.match(note, /\.agents\/mcp\/b\/src\/a\.ts: error layer/);
  assert.doesNotMatch(note, /other\.ts/);
  assert.equal(touchedNotes(session, paths, tree, checker, "s"), undefined, "cleared");
  assert.equal(checked, 1);
});

test("no findings, no note; long lists are cut", () => {
  const session = createSessionStore(memoryTempStore());
  recordTouch(session, paths, tree, "s", "/ws/.agents/mcp/b/src/a.ts");
  assert.equal(touchedNotes(session, paths, tree, { findings: () => [] }, "s"), undefined);
  recordTouch(session, paths, tree, "s", "/ws/.agents/mcp/b/src/a.ts");
  const many = Array.from({ length: 14 }, (_, n) => finding("src/a.ts", `r${n}`));
  const note = touchedNotes(session, paths, tree, { findings: () => many }, "s") ?? "";
  assert.equal(note.split("\n").filter((l) => l.startsWith("- ")).length, 11);
  assert.match(note, /4 more/);
});
