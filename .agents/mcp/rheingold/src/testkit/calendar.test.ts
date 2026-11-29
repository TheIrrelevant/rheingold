/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/calendar.ts in S11b): Shim: the calendar bridge moved to src/infra/calendar-bridge.ts and the calendar use cases to src/features/plan/logic/sync.ts (pilot S5a).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/plan (pilot S5a); this file keeps the old signatures until S11
 */
import { createPlanStore, readCalendarEvents, syncPlanCalendar as sync, type CalendarEvent } from "../features/plan/index.ts";
import { createCalendarBridge, createClock, createFs, createHasher, createPaths } from "../infra/index.ts";

export type { CalendarEvent } from "../features/plan/index.ts";

/** Events of every calendar from today 00:00 for `days` days; never throws. */
export function readCalendar(days = 3): { ok: boolean; days: number; events: CalendarEvent[]; error?: string } {
  return readCalendarEvents(createCalendarBridge(), days);
}

/** Writes plan.md items into the calendar named in its front matter; touches only events tagged rheingold:<id>. */
export function syncPlanCalendar(root: string): Record<string, unknown> {
  return sync({ store: createPlanStore(createFs(), createPaths(root)), calendar: createCalendarBridge(), clock: createClock(), hash: createHasher() });
}
