/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/checks.ts in S11b): Shim: the write, read and edit checks moved to src/features/file-rules (pilot S7a). Keeps the old root-based API for hooks/adapters.ts, hooks/pre-checks.ts and the tests until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: turkish preset (2026-11-30); earlier: bodies moved to features/file-rules; earlier: before-text through hosts/snapshot.ts (pilot S7a)
 */
import { blockedChars } from "../../kernel/index.ts";
import * as rules from "../../features/file-rules/index.ts";
import { createEditSnapshot } from "../../hosts/index.ts";
import { createFs, createPaths, createTempStore } from "../../infra/index.ts";
import type { Verdict } from "../../kernel/types.ts";

export type { Verdict } from "../../kernel/types.ts";

function deps(root: string): rules.FileRulesDeps {
  const fs = createFs();
  return { paths: createPaths(root), snapshot: createEditSnapshot(fs), files: rules.createFileText(fs), seen: rules.createSeenList(createTempStore()), blocked: blockedChars("turkish") };
}

export const checkWrite = (root: string, path: string, after: string): Verdict => rules.checkWrite(deps(root), root, path, after);

export const checkRead = (root: string, path: string, session: string): Verdict => rules.checkRead(deps(root), root, path, session);

export const applyEdit = (path: string, oldText: string, newText: string, all: boolean): string | undefined =>
  rules.applyEdit(rules.createFileText(createFs()), path, oldText, newText, all);
