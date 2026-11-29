/*
 * ---metadata---
 * type: test
 * @description: Checks how the plan.md Calendar section becomes calendar items: dates, repeat rules, windows, silent vs timed, ids.
 * last-updated: 2026-11-04
 * last-model: claude-opus-5-5
 * last-change: Calendar section only; date items, from/until, silent all-day default
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { planCalendar, planCalendarItems } from "./testkit/plan-calendar.test.ts";
import { recurringDue } from "./testkit/plan-recurring.test.ts";

const PLAN = `---
type: plan
calendar: user@example.com
---

# Plan

## Calendar

### Dates
- [date: 2026-11-05] LinkedIn: head update (owner: elizabeth)
- [date: 2026-11-10 18:30] Instagram: post 01 (owner: klaus)
- [date: 2026-11-01] Past day

### Daily
- [daily; from 2026-11-10] Engagement
- [daily: weekdays] Inbox

### Weekly
- [weekly: mon] Weekly review
- [weekly: tue,thu; from 2026-11-05; until 2026-11-26] LinkedIn posts
- [weekly: fri; until 2026-10-30] Ended series

### Monthly
- [monthly: start] Month opening
- [monthly: end] Month report
- [weekly: tue; sometime] Broken

## Now
1. - [ ] Undated item (owner: klaus)
`;

const WED = new Date(2026, 10, 4);
const items = planCalendarItems(PLAN, WED);
const byTitle = (title: string) => items.find((item) => item.title === title)!;

test("front matter names the target calendar", () => {
  assert.equal(planCalendar(PLAN), "user@example.com");
  assert.equal(planCalendar("# Plan\n"), undefined);
});

test("date items: silent all-day, a time makes an important timed event", () => {
  const head = byTitle("LinkedIn: head update");
  assert.equal(head.date, "2026-11-05");
  assert.equal(head.time, undefined);
  assert.equal(head.alarmMin, undefined);
  assert.equal(head.rrule, undefined);
  const post = byTitle("Instagram: post 01");
  assert.equal(post.time, "18:30");
  assert.equal(post.alarmMin, 30);
  assert.ok(byTitle("Past day"));
});

test("repeating items: rules, first due day, windows, no reminders", () => {
  assert.deepEqual(byTitle("Engagement").rrule, { freq: "daily" });
  assert.equal(byTitle("Engagement").date, "2026-11-10");
  assert.equal(byTitle("Engagement").alarmMin, undefined);
  assert.deepEqual(byTitle("Inbox").rrule, { freq: "weekly", days: [2, 3, 4, 5, 6] });
  assert.equal(byTitle("Weekly review").date, "2026-11-09");
  assert.deepEqual(byTitle("LinkedIn posts").rrule, { freq: "weekly", days: [3, 5], until: "2026-11-26" });
  assert.equal(byTitle("LinkedIn posts").date, "2026-11-05");
  assert.equal(byTitle("Month opening").date, "2026-12-01");
  assert.deepEqual(byTitle("Month report").rrule, { freq: "monthly", monthDays: [-1] });
  assert.equal(items.find((item) => item.title === "Ended series"), undefined);
});

test("Now items never become events; bad tags are reported", () => {
  assert.equal(items.find((item) => item.title.startsWith("Undated")), undefined);
  assert.deepEqual(recurringDue(PLAN, WED).invalid, ["- [weekly: tue; sometime] Broken"]);
});

test("due on a day honours the window", () => {
  const tasks = (date: Date) => recurringDue(PLAN, date).due.map((item) => item.task);
  assert.ok(!tasks(WED).includes("Engagement"));
  assert.deepEqual(tasks(new Date(2026, 10, 10)), ["Engagement", "Inbox", "LinkedIn posts", "Instagram: post 01 (owner: klaus)"]);
  assert.ok(!tasks(new Date(2026, 11, 1)).includes("LinkedIn posts"));
});

test("ids are stable for the same text and change with it", () => {
  assert.deepEqual(planCalendarItems(PLAN, WED).map((item) => item.id), items.map((item) => item.id));
  const edited = planCalendarItems(PLAN.replace("Weekly review", "Weekly review 2"), WED);
  assert.notEqual(edited.find((item) => item.title === "Weekly review 2")!.id, byTitle("Weekly review").id);
});
