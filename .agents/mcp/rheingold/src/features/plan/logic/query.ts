/*
 * ---metadata---
 * type: app-source
 * @description: Plan queries: the plan payload for persona_select (recurring work due today, generated views refreshed first unless the calendar is off) and the view refresh use case. Pure over PlanStore.
 * @layer: business
 * @depends: features/plan/logic/{ports,constants,recurring,view}.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: user name passed in (CP2 leak item 1); earlier: create (pilot S5a)
 */
import { PLAN_FILE } from "./constants.ts";
import type { PlanStore } from "./ports.ts";
import { recurringDue, type RecurringDue } from "./recurring.ts";
import { applyViews } from "./view.ts";

export interface PlanPayload {
  file: string;
  exists: boolean;
  /** Recurring items due today; show these first, before the Now items. */
  recurring: RecurringDue;
  text: string;
}

/** Rewrites the generated blocks of plan.md for `today`; false when the file or the markers are missing. */
export function refreshPlanView(store: PlanStore, today: Date): boolean {
  const text = store.read();
  if (text === undefined) return false;
  const next = applyViews(text, today);
  if (next.text !== text) store.write(next.text);
  return next.found;
}

/** The workspace plan as the user wrote it; a note when the file is missing. */
export function readPlan(store: PlanStore, date: Date, refreshViews: boolean, userName: string): PlanPayload {
  if (store.read() === undefined) {
    const text = `plan.md is missing. Tell ${userName}; do not invent a plan.`;
    return { file: PLAN_FILE, exists: false, recurring: recurringDue("", date), text };
  }
  if (refreshViews) refreshPlanView(store, date);
  const text = store.read() ?? "";
  return { file: PLAN_FILE, exists: true, recurring: recurringDue(text, date), text };
}
