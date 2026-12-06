/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/git.ts in S11b): Shim: the workspace git checks moved to src/features/git-hooks (pilot S7b). Keeps the old repo-based API for hook.ts and the tests until S9.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: turkish preset (2026-11-30); earlier: bodies moved to features/git-hooks over infra/git.ts
 */
import { blockedChars } from "../../kernel/index.ts";
import * as hooks from "../../features/git-hooks/index.ts";
import { createFs, createGit, createPaths } from "../../infra/index.ts";

const deps = (repo: string): hooks.GitHooksDeps => {
  const fs = createFs();
  return { git: createGit(), paths: createPaths(repo), exists: (path) => fs.exists(path), blocked: blockedChars("turkish") };
};

/** Returns the list of problems; empty means the commit may proceed. */
export const preCommit = (repo: string): string[] => hooks.preCommit(deps(repo), repo);

export const prePush = (repo: string): string[] => hooks.prePush(deps(repo), repo);

/** Writes pre-commit and pre-push into a repository so both call this module. */
export const installGitHooks = (repo: string, node: string, hookEntry: string): void => hooks.installGitHooks(createGit(), repo, node, hookEntry);
