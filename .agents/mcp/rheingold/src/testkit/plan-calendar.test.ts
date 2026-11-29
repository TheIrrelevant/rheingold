/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/plan-calendar.ts in S11b): Shim: calendar items moved to src/features/plan/logic/calendar-items.ts (pilot S5a); planCalendarItems keeps its default day and the sha1 short hash here.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/plan (pilot S5a); this file keeps the old signatures until S11
 */
import { planCalendarItems as items, shortHash, type CalendarItem } from "../features/plan/index.ts";
import { createHasher } from "../infra/index.ts";

export { planCalendar } from "../features/plan/index.ts";
export type { CalendarItem } from "../features/plan/index.ts";

export function planCalendarItems(text: string, today: Date = new Date()): CalendarItem[] {
  return items(text, today, shortHash(createHasher()));
}
