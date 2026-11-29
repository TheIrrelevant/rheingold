/*
 * ---metadata---
 * type: test
 * @description: Checks the Recurring section of plan.md: tags, due dates, order, invalid lines.
 * last-updated: 2026-11-06
 * last-model: claude-opus-5-5
 * last-change: test that generated calendar-view blocks are skipped
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRecurring, recurringDue } from "./testkit/plan-recurring.test.ts";

const PLAN = `# Plan

## Recurring

### Daily
- [daily] Check Buffer status
- [daily: weekdays] Inbox

### Weekly
- [weekly: mon] Weekly review
- [weekly: wed] Mid-week check
- [weekly: tue,thu] Posting days

### Monthly
- [monthly: start] Month opening
- [monthly: end] Month report
- [monthly: 31] Day 31 task
- [weekly: someday] Broken tag
- plain line without tag

## Now
- [weekly: mon] Not recurring, outside the section
`;

test("generated calendar-view blocks are skipped, not reported as invalid", () => {
  const text = `## 🟦 Daily Jobs

<!-- calendar-view:month:start -->
- **Tue 10.11**
  - 🔴 **18:30** Instagram: publish post 01
<!-- calendar-view:month:end -->
- [daily] Real item
`;
  const { items, invalid } = parseRecurring(text);
  assert.deepEqual(items.map((item) => item.task), ["Real item"]);
  assert.deepEqual(invalid, []);
});

const titles = (date: Date) => recurringDue(PLAN, date).due.map((item) => item.task);

test("only the Recurring section is parsed and bad lines are reported", () => {
  const { items, invalid } = parseRecurring(PLAN);
  assert.equal(items.length, 8);
  assert.deepEqual(invalid, ["- [weekly: someday] Broken tag", "- plain line without tag"]);
});

test("Wednesday 2026-11-04: daily first, then the Wednesday item", () => {
  const due = recurringDue(PLAN, new Date(2026, 10, 4));
  assert.equal(due.today, "2026-11-04 wed");
  assert.deepEqual(due.due.map((item) => item.task), ["Check Buffer status", "Inbox", "Mid-week check"]);
});

test("Monday and a multi-day weekly tag", () => {
  assert.ok(titles(new Date(2026, 10, 2)).includes("Weekly review"));
  assert.ok(titles(new Date(2026, 10, 3)).includes("Posting days"));
  assert.ok(titles(new Date(2026, 10, 5)).includes("Posting days"));
});

test("weekend skips weekday-only daily items", () => {
  const sunday = titles(new Date(2026, 10, 8));
  assert.ok(sunday.includes("Check Buffer status"));
  assert.ok(!sunday.includes("Inbox"));
});

test("month start, month end, and day 31 in a 30-day month", () => {
  assert.ok(titles(new Date(2026, 11, 1)).includes("Month opening"));
  const end = titles(new Date(2026, 10, 30));
  assert.ok(end.includes("Month report"));
  assert.ok(end.includes("Day 31 task"));
  assert.ok(!titles(new Date(2026, 10, 29)).includes("Month report"));
});

test("a plan without a Recurring section has nothing due", () => {
  assert.deepEqual(recurringDue("# Plan\n\n## Now\n", new Date(2026, 10, 4)).due, []);
});
