/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the advisor-budget feature. Re-exports only.
 * @layer: surface
 * @depends: features/advisor-budget/logic.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hook rule (pilot S9b); earlier: create (pilot S7b)
 */
export { advisorNote, contextTokens, DEFAULT_LIMIT, type AdvisorBudget } from "./logic.ts";
export { advisorBudgetRule } from "./rules.ts";
