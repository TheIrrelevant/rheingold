/*
 * ---metadata---
 * type: app-source
 * @description: Calendar use cases: plan_calendar_sync (plan items into the calendar named in the front matter, views refreshed) and calendar_read (events of every calendar for N days). Pure over PlanStore, Calendar, Clock and Hash.
 * @layer: business
 * @depends: kernel/ports.ts, features/plan/logic/{ports,calendar-items,query}.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { Calendar, Clock, Hash } from "../../../kernel/index.ts";
import { planCalendar, planCalendarItems } from "./calendar-items.ts";
import type { PlanStore } from "./ports.ts";
import { refreshPlanView } from "./query.ts";

export interface CalendarEvent {
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  calendar: string;
  location: string;
  fromPlan: boolean;
}

export type SyncDeps = { store: PlanStore; calendar: Calendar; clock: Clock; hash: Hash };

export const shortHash = (hash: Hash) => (text: string): string => hash.sha1(text).slice(0, 12);

/** Events of every calendar from today 00:00 for `days` days; never throws. */
export function readCalendarEvents(calendar: Calendar, days: number): { ok: boolean; days: number; events: CalendarEvent[]; error?: string } {
  const result = calendar.read(days);
  return {
    ok: result.ok === true,
    days,
    events: (result.events as CalendarEvent[] | undefined) ?? [],
    ...(result.ok === true ? {} : { error: String(result.error) })
  };
}

/** Writes plan.md items into the calendar named in its front matter; touches only events tagged rheingold:<id>. */
export function syncPlanCalendar(deps: SyncDeps): Record<string, unknown> {
  const text = deps.store.read();
  if (text === undefined) return { ok: false, error: "plan.md is missing" };
  const calendar = planCalendar(text);
  if (!calendar) return { ok: false, error: "plan.md front matter has no `calendar:` line" };
  const items = planCalendarItems(text, deps.clock.now(), shortHash(deps.hash));
  const view = refreshPlanView(deps.store, deps.clock.now());
  return {
    view, ...deps.calendar.sync(calendar, JSON.stringify({ items })), items: items.map((item) => `${item.date} ${item.title}`) };
}
