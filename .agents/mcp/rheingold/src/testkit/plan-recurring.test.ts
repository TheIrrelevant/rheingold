/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/plan-recurring.ts in S11b): Shim: the recurring section parser moved to src/features/plan/logic/recurring.ts (pilot S5a); recurringDue keeps its default day here.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/plan (pilot S5a); this file keeps the old signatures until S11
 */
import { recurringDue as due, type RecurringDue } from "../features/plan/index.ts";

export { isDue, parseRecurring, sectionLines, tokensOf, ymd } from "../features/plan/index.ts";
export type { Cadence, RecurringDue, RecurringItem } from "../features/plan/index.ts";

export function recurringDue(text: string, date: Date = new Date()): RecurringDue {
  return due(text, date);
}
