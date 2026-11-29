/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/vault-rules.ts in S11b): Shim: vault naming (Protocol C) moved to src/features/vault/logic/naming.ts (pilot S7a). Keeps the old root-based API for hooks/adapters.ts and the tests with the legacy fixed names until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/vault
 */
import * as vault from "../../features/vault/index.ts";
import { createPaths } from "../../infra/index.ts";
import type { Verdict } from "../../kernel/types.ts";
import { LEGACY_NAMES } from "./vault-index.test.ts";

export const checkVaultWrite = (root: string, path: string, after: string): Verdict => vault.checkVaultWrite(createPaths(root), LEGACY_NAMES, path, after);

export const checkVaultCommand = (command: string, root: string, cwd: string = root): Verdict =>
  vault.checkVaultCommand(createPaths(root), LEGACY_NAMES, command, cwd);
