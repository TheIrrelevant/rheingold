/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/plan-view.ts in S11b): Shim: the generated plan views moved to src/features/plan/logic/view.ts and the refresh use case to logic/query.ts (pilot S5a).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/plan (pilot S5a); this file keeps the old signatures until S11
 */
import { createPlanStore, refreshPlanView, renderViews as render } from "../features/plan/index.ts";
import { createFs, createPaths } from "../infra/index.ts";

export { dot, LEGEND } from "../features/plan/index.ts";

export function renderViews(text: string, today: Date = new Date()): Record<"month" | "week", string> {
  return render(text, today);
}

/** Replaces every block between its markers; returns false when no marker pair is found. */
export function writePlanView(root: string, today: Date = new Date()): boolean {
  return refreshPlanView(createPlanStore(createFs(), createPaths(root)), today);
}
