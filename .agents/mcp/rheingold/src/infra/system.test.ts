/*
 * ---metadata---
 * type: test
 * @description: Contract cases of the system adapters without side effects on the machine: root depth equals today's workspaceRootFromModule, Paths, Clock, Hash, Log, Transcript tail, UsageSnapshot, Git (failing repo, hook install in a temp repo), Calendar (non-macOS and disabled paths only, never compiles or touches EventKit), Pinger (missing script only, no sound).
 * @depends: infra/*.ts, catalog.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { workspaceRootFromModule } from "../testkit/catalog.test.ts";
import { createCalendarBridge } from "./calendar-bridge.ts";
import { createClock, fixedClock } from "./clock.ts";
import { createGit } from "./git.ts";
import { createHasher } from "./hash.ts";
import { createLog } from "./log.ts";
import { createPaths } from "./paths.ts";
import { createPinger } from "./pinger.ts";
import { packageDir, workspaceRoot } from "./root.ts";
import { createTranscript } from "./transcript.ts";
import { createUsageSnapshot } from "./usage.ts";

const here = dirname(fileURLToPath(import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), "rheingold-system-"));

test("root: same workspace root as today, package folder holds native/calendar.swift", () => {
  assert.equal(workspaceRoot(), workspaceRootFromModule(join(here, "..")));
  assert.equal(statSync(join(packageDir(), "native", "calendar.swift")).isFile(), true);
});

test("Paths: node semantics, fixed root and home", () => {
  const paths = createPaths("/ws", "/home/u");
  assert.equal(paths.root, "/ws");
  assert.equal(paths.home, "/home/u");
  assert.equal(paths.join("/ws", "a", "..", "b.ts"), "/ws/b.ts");
  assert.equal(paths.relative("/ws", "/ws/x/y.md"), "x/y.md");
  assert.equal(paths.extname("a/b.test.ts"), ".ts");
  assert.equal(paths.extname(".gitignore"), "");
  assert.equal(paths.basename("/a/b.md", ".md"), "b");
  assert.equal(paths.isAbsolute("x"), false);
});

test("Clock, Hash, Log", () => {
  const at = new Date("2026-11-29T10:00:00Z");
  assert.equal(fixedClock(at).now().toISOString(), at.toISOString());
  assert.ok(Math.abs(createClock().now().getTime() - Date.now()) < 5_000);
  assert.equal(createHasher().sha1("abc"), "a9993e364706816aba3e25717850c26c9cd0d89d");
  const lines: string[] = [];
  createLog((t) => lines.push(t)).error("broken");
  assert.deepEqual(lines, ["broken\n"]);
});

test("Transcript: tail and text, undefined when missing", () => {
  const file = join(scratch, "t.jsonl");
  writeFileSync(file, "0123456789");
  const transcript = createTranscript();
  assert.equal(transcript.tail(file, 4), "6789");
  assert.equal(transcript.tail(file, 100), "0123456789");
  assert.equal(transcript.text(file), "0123456789");
  assert.equal(transcript.tail(join(scratch, "none"), 4), undefined);
  assert.equal(transcript.text(join(scratch, "none")), undefined);
});

test("UsageSnapshot: raw text or undefined", () => {
  const file = join(scratch, "usage.json");
  assert.equal(createUsageSnapshot(file).read(), undefined);
  writeFileSync(file, '{"at":1}');
  assert.equal(createUsageSnapshot(file).read(), '{"at":1}');
});

test("Git: undefined outside a repo; hook files are written executable", () => {
  const git = createGit();
  assert.equal(git.run(join(scratch, "no-repo"), ["status"]), undefined);
  const repo = join(scratch, "repo");
  mkdirSync(join(repo, ".git", "hooks"), { recursive: true });
  git.installHook(repo, "pre-commit", "#!/bin/sh\nexit 0\n");
  assert.equal(statSync(join(repo, ".git", "hooks", "pre-commit")).mode & 0o777, 0o755);
});

test("Calendar: refuses off macOS and when disabled, without compiling", () => {
  const source = join(scratch, "missing.swift");
  assert.deepEqual(createCalendarBridge({ source, platform: "linux" }).read(3), {
    ok: false,
    error: "macOS Calendar is only available on macOS"
  });
  assert.deepEqual(createCalendarBridge({ source, platform: "darwin", disabled: true }).sync("x", "{}"), {
    ok: false,
    error: "calendar disabled (RHEINGOLD_NO_CALENDAR)"
  });
});

test("Pinger: a missing script is ignored", () => {
  assert.doesNotThrow(() => createPinger(join(scratch, "no-ping.sh")).play("session.start"));
});
