/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/band-parse.ts in S11b): Shim: the content file parser moved to src/features/content-band/logic/parse.ts (pilot S7a). Keeps CONTENT_FILE (legacy fixed path, used by hooks/pre-checks.ts) and the old exports until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/content-band; earlier: stages queued and published after approved
 */
export { parseContent, sectionRole, signatures, STAGES, type ContentDoc, type Post, type Signature, type Stage } from "../../features/content-band/index.ts";

/** A monthly content file: VAULT/3-Agency/<Platform>/<Brand>/3-Content/<YYYY-MM>/<YYYY-MM>-content.md */
export const CONTENT_FILE = /[\\/]VAULT[\\/]3-Agency[\\/][^\\/]+[\\/][^\\/]+[\\/]3-Content[\\/]\d{4}-\d{2}[\\/]\d{4}-\d{2}-content\.md$/i;
