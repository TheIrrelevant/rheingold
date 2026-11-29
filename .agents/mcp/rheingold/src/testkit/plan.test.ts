/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/plan.ts in S11b): Shim: readPlan moved to src/features/plan/logic/query.ts (pilot S5a); the RHEINGOLD_NO_CALENDAR check stays here until session reads config.flags (S7).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: legacy user name passed (CP2 leak item 1); earlier: bodies moved to features/plan (pilot S5a); this file keeps the old signatures until S11
 */
import { createPlanStore, readPlan as read, type PlanPayload } from "../features/plan/index.ts";
import { createFs, createPaths } from "../infra/index.ts";

export { PLAN_FILE } from "../features/plan/index.ts";
export type { PlanPayload } from "../features/plan/index.ts";

/** The workspace plan as written by the user; a note when the file is missing. */
export function readPlan(root: string, date: Date = new Date()): PlanPayload {
  return read(createPlanStore(createFs(), createPaths(root)), date, !process.env.RHEINGOLD_NO_CALENDAR, "the user");
}
