/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the git-hooks feature. Re-exports only.
 * @layer: surface
 * @depends: features/git-hooks/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b)
 */
export { hookScript, installGitHooks, preCommit, prePush, type GitHooksDeps } from "./logic.ts";
