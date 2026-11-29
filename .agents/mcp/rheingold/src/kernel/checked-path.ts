/*
 * ---metadata---
 * type: app-source
 * @description: Which workspace files the file rules check (inside the root, not in an excluded folder or exempt file) and the metadata rule by path. Pure over Paths; shared by file-rules and the git hooks (draft section 5).
 * @layer: shared
 * @depends: kernel/ports.ts, exclusions.ts, file-checks.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a): moved from hooks/rules.ts, node:path replaced by Paths
 */
import { checkedParts } from "./exclusions.ts";
import { metadataRule } from "./file-checks.ts";
import type { Paths } from "./ports.ts";

/** Lower-case extension without the dot. */
export function extOf(paths: Paths, path: string): string {
  return paths.extname(path).slice(1).toLowerCase();
}

export function isChecked(paths: Paths, root: string, path: string): boolean {
  const rel = paths.relative(root, path);
  if (!rel || rel.startsWith("..") || paths.isAbsolute(rel)) {
    return false;
  }
  return checkedParts(rel.split(/[\\/]/), paths.basename(path), extOf(paths, path));
}

/** true: header present; false: required but missing; undefined: the file type needs none. */
export function hasMetadata(paths: Paths, path: string, content: string): boolean | undefined {
  return metadataRule(extOf(paths, path), content);
}
