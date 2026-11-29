/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the file-rules feature. Re-exports only.
 * @layer: surface
 * @depends: features/file-rules/logic.ts, io.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hook rule (pilot S9b); earlier: create (pilot S7a)
 */
export { applyEdit, checkRead, checkWrite, type FileRulesDeps, type FileText, type SeenList } from "./logic.ts";
export { createFileText, createSeenList } from "./io.ts";
export { fileRulesRule } from "./rules.ts";
