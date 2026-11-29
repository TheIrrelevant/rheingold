/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the process-guard feature. Re-exports only.
 * @layer: surface
 * @depends: features/process-guard/logic.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hook rule (pilot S9b); earlier: create (pilot S7a)
 */
export { checkCode, checkCommand, killTargets, segments } from "./logic.ts";
export { processGuardRule } from "./rules.ts";
