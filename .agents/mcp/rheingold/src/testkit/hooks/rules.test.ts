/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/rules.ts in S11b): Shim for the file rules: the pure checks moved to src/kernel/file-checks.ts and src/kernel/exclusions.ts (pilot S2); extOf, isChecked and hasMetadata keep their path-based signatures here until their callers move (S7), removed in S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: isChecked / hasMetadata / extOf moved to kernel/checked-path.ts (pilot S7a); earlier: bodies moved to kernel; path handling (node:path) stays here
 */
import * as kernel from "../../kernel/index.ts";
import { createPaths } from "../../infra/index.ts";

export { hasTurkish, metadataPreview, newTurkishLines } from "../../kernel/file-checks.ts";

/** Path helpers only (no root use), so any root works. */
const paths = createPaths("/");

export const extOf = (path: string): string => kernel.extOf(paths, path);

export const isChecked = (root: string, path: string): boolean => kernel.isChecked(paths, root, path);

export const hasMetadata = (path: string, content: string): boolean | undefined => kernel.hasMetadata(paths, path, content);
