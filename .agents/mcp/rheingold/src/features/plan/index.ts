/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the plan feature. Re-exports only.
 * @layer: surface
 * @depends: features/plan/logic/*.ts, io.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
export { PLAN_FILE } from "./logic/constants.ts";
export type { PlanStore } from "./logic/ports.ts";
export { isDue, parseRecurring, recurringDue, sectionLines, tokensOf, ymd } from "./logic/recurring.ts";
export type { Cadence, RecurringDue, RecurringItem } from "./logic/recurring.ts";
export { planCalendar, planCalendarItems } from "./logic/calendar-items.ts";
export type { CalendarItem, ShortHash } from "./logic/calendar-items.ts";
export { applyViews, dot, LEGEND, renderViews } from "./logic/view.ts";
export { readPlan, refreshPlanView, type PlanPayload } from "./logic/query.ts";
export { readCalendarEvents, shortHash, syncPlanCalendar, type CalendarEvent, type SyncDeps } from "./logic/sync.ts";
export { createPlanStore } from "./io.ts";
export { registerPlanTools } from "./tools.ts";
