/*
 * ---metadata---
 * type: test
 * @description: Git checks with a fake Git port: Turkish lines and missing headers in staged files, legacy files, CHANGELOG.md staged / pushed, the installed hook scripts.
 * @depends: features/git-hooks/index.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: deps carry the turkish preset (2026-11-30); earlier: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { blockedChars, type Git } from "../../kernel/index.ts";
import { createPaths } from "../../infra/paths.ts";
import * as hooks from "./index.ts";

const HEAD = "/*\n * ---metadata---\n * type: app-source\n */\n";
const turkish = String.fromCharCode(0x15f);

function fakeGit(answers: Record<string, string | undefined>): Git & { hooks: Record<string, string> } {
  const installed: Record<string, string> = {};
  return { run: (_repo, args) => answers[args.join(" ")], installHook: (_repo, name, body) => void (installed[name] = body), hooks: installed };
}
const deps = (git: Git, changelog = true): hooks.GitHooksDeps => ({ git, paths: createPaths("/r"), exists: (p) => changelog && p.endsWith("CHANGELOG.md"), blocked: blockedChars("turkish") });

test("pre-commit: Turkish, headers, legacy files, changelog", () => {
  const git = fakeGit({
    "diff --cached --name-only --diff-filter=ACMR": "a.ts\nlegacy.ts\nnew.ts\n",
    "show :a.ts": `${HEAD}const s = "${turkish}";\n`,
    "show HEAD:a.ts": `${HEAD}const s = 1;\n`,
    "show :legacy.ts": "const x = 2;\n",
    "show HEAD:legacy.ts": "const x = 1;\n",
    "show :new.ts": "const y = 1;\n"
  });
  assert.deepEqual(hooks.preCommit(deps(git), "/r"), ["Turkish characters added in a.ts", "Missing metadata header in new.ts", "CHANGELOG.md must be staged with this commit"]);
  assert.deepEqual(hooks.preCommit(deps(git, false), "/r").length, 2);
});

test("pre-push: outgoing commits must touch CHANGELOG.md", () => {
  const base = { "rev-parse --abbrev-ref --symbolic-full-name @{u}": "origin/main\n", "rev-list --count origin/main..HEAD": "2\n" };
  assert.deepEqual(hooks.prePush(deps(fakeGit({ ...base, "diff --name-only origin/main..HEAD": "src/a.ts\n" })), "/r"), ["Outgoing commits do not update CHANGELOG.md"]);
  assert.deepEqual(hooks.prePush(deps(fakeGit({ ...base, "diff --name-only origin/main..HEAD": "CHANGELOG.md\n" })), "/r"), []);
  assert.deepEqual(hooks.prePush(deps(fakeGit({})), "/r"), []);
});

test("install writes both scripts", () => {
  const git = fakeGit({});
  hooks.installGitHooks(git, "/r", "/bin/node", "/x/hook.ts");
  assert.deepEqual(Object.keys(git.hooks), ["pre-commit", "pre-push"]);
  assert.match(git.hooks["pre-push"], /exec "\/bin\/node" --experimental-strip-types "\/x\/hook\.ts" git pre-push/);
});
