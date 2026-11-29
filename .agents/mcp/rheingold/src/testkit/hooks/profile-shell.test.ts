/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/profile-shell.ts in S11b): Shim: the profile lock's shell check moved to src/features/profile-lock/logic/shell.ts (pilot S7a). Keeps the old root-based API for hooks/pre-checks.ts and the tests until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/profile-lock
 */
import * as lock from "../../features/profile-lock/index.ts";
import { createPaths } from "../../infra/index.ts";
import type { Verdict } from "../../kernel/types.ts";
import { LEGACY_LOCK } from "./profile-lock.test.ts";

export const locate = (root: string, cwd: string, word: string): lock.Where => lock.locate(createPaths(root), LEGACY_LOCK, cwd, word);

export const checkProfileCommand = (command: string, root: string, cwd: string = root): Verdict =>
  lock.checkProfileCommand(createPaths(root), LEGACY_LOCK, command, cwd);
