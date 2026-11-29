/*
 * ---metadata---
 * type: app-source
 * @description: Calendar items of the Recurring section: one silent all-day event per item (repeating with RRULE and end date, timed items with an alarm), stable ids from a short hash; the target calendar from the front matter. Pure.
 * @layer: business
 * @depends: features/plan/logic/recurring.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: moved from plan-calendar.ts (pilot S5a); hash and day passed in
 */
import { isDue, parseRecurring, tokensOf, ymd, type RecurringItem } from "./recurring.ts";

export interface CalendarItem {
  /** Stable id from the item line; a changed line becomes a new event and the old one is removed. */
  id: string;
  title: string;
  /** First day, YYYY-MM-DD (local). */
  date: string;
  /** HH:MM for an important timed event; absent for a silent all-day event. */
  time?: string;
  durationMin?: number;
  /** Minutes before start; only timed events get a reminder. */
  alarmMin?: number;
  rrule?: { freq: "daily" | "weekly" | "monthly"; days?: number[]; monthDays?: number[]; until?: string };
  notes: string;
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const TIMED_ALARM = 30;
const LOOKAHEAD_DAYS = 400;

/** Short id hash of a text (first 12 hex digits of sha1). */
export type ShortHash = (text: string) => string;

/** "LinkedIn: move posts ... (owner: klaus)" -> "LinkedIn: move posts ..." */
function titleOf(task: string): string {
  const bare = task.replace(/\s*\((?:owner|due):[^)]*\)\s*$/i, "").replace(/`/g, "").trim();
  if (bare.length <= 90) return bare;
  return `${bare.slice(0, bare.lastIndexOf(" ", 87))}...`;
}

/** The plan's target calendar from the front matter line `calendar: <title>`. */
export function planCalendar(text: string): string | undefined {
  const head = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? "";
  return /^calendar:\s*(.+)$/m.exec(head)?.[1].trim();
}

function rule(item: RecurringItem): CalendarItem["rrule"] {
  const tokens = tokensOf(item).filter(Boolean);
  const until = item.until ? { until: item.until } : {};
  if (item.cadence === "daily") {
    return tokens.includes("weekdays") ? { freq: "weekly", days: [2, 3, 4, 5, 6], ...until } : { freq: "daily", ...until };
  }
  if (item.cadence === "weekly") {
    return { freq: "weekly", days: tokens.map((token) => WEEKDAYS.indexOf(token.slice(0, 3)) + 1), ...until };
  }
  const monthDays = tokens.map((token) => (token === "start" ? 1 : token === "end" || token === "31" ? -1 : Number(token)));
  return { freq: "monthly", monthDays, ...until };
}

/** First local day on or after max(today, from) when the item is due; undefined when none is left. */
function firstDue(item: RecurringItem, today: Date): string | undefined {
  const start = item.from && item.from > ymd(today) ? new Date(`${item.from}T00:00:00`) : today;
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  for (let step = 0; step < LOOKAHEAD_DAYS; step += 1) {
    if (item.until && ymd(day) > item.until) return undefined;
    if (isDue(item, day)) return ymd(day);
    day.setDate(day.getDate() + 1);
  }
  return undefined;
}

function toCalendar(item: RecurringItem, today: Date, hash: ShortHash): CalendarItem[] {
  const timed = item.time ? { time: item.time, durationMin: 30, alarmMin: TIMED_ALARM } : {};
  const tag = `[${item.cadence}${item.when ? `: ${item.when}` : ""}${item.time ? ` ${item.time}` : ""}]`;
  const base = { title: titleOf(item.task), notes: `plan.md Recurring ${tag}\n${item.task}`, ...timed };
  const key = `${item.cadence}|${item.when}|${item.time ?? ""}|${item.from ?? ""}|${item.until ?? ""}|${item.task}`;
  if (item.cadence === "date") {
    return tokensOf(item).map((date) => ({ id: `d-${hash(`${key}|${date}`)}`, date, ...base }));
  }
  const date = firstDue(item, today);
  return date ? [{ id: `r-${hash(key)}`, date, rrule: rule(item), ...base }] : [];
}

/** Every calendar item of the Recurring section; repeating series that already ended are left out. */
export function planCalendarItems(text: string, today: Date, hash: ShortHash): CalendarItem[] {
  return parseRecurring(text).items.flatMap((item) => toCalendar(item, today, hash));
}
