/*
 * ---metadata---
 * type: app-source
 * @description: Generated views inside plan.md Daily Jobs: the month (grid + 14-day agenda) and the current week (7 days), and their replacement between the calendar-view markers. Pure.
 * @layer: business
 * @depends: features/plan/logic/recurring.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: moved from plan-view.ts (pilot S5a); writing the file is the refreshPlanView use case
 */
import { isDue, parseRecurring, ymd, type RecurringItem } from "./recurring.ts";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AGENDA_DAYS = 14;

const marker = (block: string, edge: "start" | "end") => `<!-- calendar-view:${block}:${edge} -->`;
const label = (date: Date) => `${DAY_NAMES[date.getDay()]} ${ymd(date).slice(8)}.${ymd(date).slice(5, 7)}`;
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Colour dot by category: important (timed), monthly routine, LinkedIn, Instagram, other. */
export function dot(item: RecurringItem): string {
  if (item.time) return "🔴";
  if (item.cadence === "monthly") return "🟢";
  if (/linkedin/i.test(item.task)) return "🔵";
  if (/instagram/i.test(item.task)) return "🟣";
  return "⚪";
}

export const LEGEND = "🔴 important (timed) · 🔵 LinkedIn · 🟣 Instagram · 🟢 monthly routine · ⚪ other";

function short(item: RecurringItem, max = 70): string {
  const bare = item.task.replace(/\s*\((?:owner|due):[^)]*\)\s*$/i, "").replace(/`/g, "").replace(/^Agency \/ /, "").trim();
  const text = bare.length <= max ? bare : `${bare.slice(0, bare.lastIndexOf(" ", max - 3))}...`;
  return `${dot(item)} ${item.time ? `**${item.time}** ${text}` : text}`;
}

function dueOn(items: RecurringItem[], date: Date): RecurringItem[] {
  return items.filter((item) => isDue(item, date)).sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));
}

/** Monday-first grid of the current month; a day with work is bold with one dot per item, today in brackets. */
function monthGrid(items: RecurringItem[], today: Date): string {
  const year = today.getFullYear();
  const month = today.getMonth();
  const rows = [`**${MONTHS[month]} ${year}**`, "", "| Mon | Tue | Wed | Thu | Fri | Sat | Sun |", "|:-:|:-:|:-:|:-:|:-:|:-:|:-:|"];
  let cells: string[] = Array((new Date(year, month, 1).getDay() + 6) % 7).fill(" ");
  const days = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= days; day += 1) {
    const date = new Date(year, month, day);
    const due = dueOn(items, date);
    let cell = due.length ? `**${day}** ${due.slice(0, 4).map(dot).join("")}` : String(day);
    if (ymd(date) === ymd(today)) cell = `[${cell}]`;
    cells.push(cell);
    if (cells.length === 7) {
      rows.push(`| ${cells.join(" | ")} |`);
      cells = [];
    }
  }
  if (cells.length) rows.push(`| ${[...cells, ...Array(7 - cells.length).fill(" ")].join(" | ")} |`);
  return rows.join("\n");
}

function agenda(items: RecurringItem[], today: Date): string {
  const lines = [`**Next ${AGENDA_DAYS} days**`, ""];
  for (let step = 0; step < AGENDA_DAYS; step += 1) {
    const date = addDays(today, step);
    const due = dueOn(items, date);
    if (due.length) lines.push(`- **${label(date)}**${step === 0 ? " (today)" : ""}`, ...due.map((item) => `  - ${short(item)}`));
  }
  if (lines.length === 2) lines.push("- nothing scheduled");
  return lines.join("\n");
}

/** Monday to Sunday of the current week as a 7-column table; row n holds the n-th item of each day. */
function week(items: RecurringItem[], today: Date): string {
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, step) => addDays(monday, step));
  const head = days.map((date) => (ymd(date) === ymd(today) ? `[${label(date)}]` : label(date)));
  const columns = days.map((date) => dueOn(items, date).map((item) => short(item, 40).replace(/\|/g, "/")));
  const depth = Math.max(1, ...columns.map((column) => column.length));
  const rows = Array.from({ length: depth }, (_, row) => `| ${columns.map((column) => column[row] ?? " ").join(" | ")} |`);
  return [`**Week ${label(monday)} - ${label(days[6])}**`, "", `| ${head.join(" | ")} |`, `|${"---|".repeat(7)}`, ...rows].join("\n");
}

/** The generated blocks by marker name. */
export function renderViews(text: string, today: Date): Record<"month" | "week", string> {
  const { items } = parseRecurring(text);
  const stamp = `_Generated ${ymd(today)}. Bold day = work, one dot per item, [ ] = today._\n\n${LEGEND}`;
  return {
    month: [stamp, "", monthGrid(items, today), "", agenda(items, today)].join("\n"),
    week: week(items, today)
  };
}

/** Replaces every block between its markers; `found` is false when no marker pair exists. */
export function applyViews(text: string, today: Date): { text: string; found: boolean } {
  let updated = text;
  let found = false;
  for (const [block, body] of Object.entries(renderViews(text, today))) {
    const start = updated.indexOf(marker(block, "start"));
    const end = updated.indexOf(marker(block, "end"));
    if (start < 0 || end < start) continue;
    found = true;
    updated = `${updated.slice(0, start + marker(block, "start").length)}\n${body}\n${updated.slice(end)}`;
  }
  return { text: updated, found };
}
