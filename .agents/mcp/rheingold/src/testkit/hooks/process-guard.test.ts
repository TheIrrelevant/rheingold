/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/process-guard.ts in S11b): Shim: the process guard moved to src/features/process-guard and the shared shell helpers to src/kernel/shell-command.ts (pilot S7a). Keeps the old imports for hooks and tests until S9.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/process-guard and kernel/shell-command.ts; earlier: add after a subagent's pkill -f "cat" closed every user app on 2026-10-26
 */
export { commandIndex, SHELL_TOOLS } from "../../kernel/index.ts";
export { checkCode, checkCommand, killTargets, segments } from "../../features/process-guard/index.ts";
