/*
 * ---metadata---
 * type: test
 * @description: Checks the git pre-commit and pre-push rules against a temporary repository.
 * last-updated: 2026-10-24
 * last-model: claude-opus-5-5
 * last-change: cover staged metadata, Turkish lines, and CHANGELOG.md
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { preCommit } from "./testkit/hooks/git.test.ts";

function repo(): string {
  const dir = mkdtempSync(join(tmpdir(), "rheingold-git-"));
  const run = (...args: string[]) => execFileSync("git", ["-C", dir, ...args], { stdio: "ignore" });
  run("init", "-q");
  run("config", "user.email", "t@t");
  run("config", "user.name", "t");
  writeFileSync(join(dir, "legacy.md"), "# legacy\n");
  run("add", ".");
  run("commit", "-qm", "init");
  return dir;
}

const add = (dir: string, file: string, content: string) => {
  writeFileSync(join(dir, file), content);
  execFileSync("git", ["-C", dir, "add", file]);
};

test("pre-commit blocks new files without metadata and Turkish lines", () => {
  const dir = repo();
  add(dir, "new.md", "# none\n");
  assert.match(preCommit(dir).join(), /Missing metadata header in new\.md/);
  add(dir, "new.md", "---\ndescription: x\n---\n\u015fey\n");
  assert.match(preCommit(dir).join(), /Turkish characters added in new\.md/);
  add(dir, "new.md", "---\ndescription: x\n---\nok\n");
  assert.deepEqual(preCommit(dir), []);
});

test("pre-commit keeps legacy files editable", () => {
  const dir = repo();
  add(dir, "legacy.md", "# legacy\nmore\n");
  assert.deepEqual(preCommit(dir), []);
});

test("pre-commit requires CHANGELOG.md when the repo has one", () => {
  const dir = repo();
  add(dir, "CHANGELOG.md", "---\ndescription: log\n---\n");
  execFileSync("git", ["-C", dir, "commit", "-qm", "log"]);
  add(dir, "a.md", "---\ndescription: a\n---\n");
  assert.match(preCommit(dir).join(), /CHANGELOG\.md must be staged/);
  add(dir, "CHANGELOG.md", "---\ndescription: log\n---\n- a\n");
  assert.deepEqual(preCommit(dir), []);
});
