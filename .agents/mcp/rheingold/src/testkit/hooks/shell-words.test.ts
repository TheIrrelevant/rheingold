/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/shell-words.ts in S11b): Shim: the shell tokenizer moved to src/kernel/shell-words.ts (pilot S2); kept until its importers move (S7), removed in S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: body moved to kernel/shell-words.ts; this file re-exports it
 */
export { heredocWord, shellSegments, stripHeredocs } from "../../kernel/shell-words.ts";
export type { Segment } from "../../kernel/shell-words.ts";
