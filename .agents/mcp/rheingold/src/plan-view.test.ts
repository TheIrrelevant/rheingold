/*
 * ---metadata---
 * type: test
 * @description: Checks the generated Daily Jobs views in plan.md: month grid, 14-day agenda, current week, marker replacement.
 * last-updated: 2026-11-04
 * last-model: claude-opus-5-5
 * last-change: month and week blocks
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { renderViews, writePlanView } from "./testkit/plan-view.test.ts";

const PLAN = `# Plan

## Daily Jobs

### Monthly

<!-- calendar-view:month:start -->
old month
<!-- calendar-view:month:end -->

### Weekly

<!-- calendar-view:week:start -->
old week
<!-- calendar-view:week:end -->

- [weekly: tue,thu; until 2026-11-26] LinkedIn

### Dated Tasks

- [date: 2026-11-05] Head update (owner: elizabeth)
- [date: 2026-11-10 18:30] Post 01

### Monthly Routines

- [monthly: end] Reports

## Now
`;

const WED = new Date(2026, 10, 4);

test("month block: only the current month, work days and today marked, then the agenda", () => {
  const { month } = renderViews(PLAN, WED);
  assert.match(month, /\*\*November 2026\*\*/);
  assert.doesNotMatch(month, /December/);
  assert.match(month, /\| \[4\] \|/);
  assert.match(month, /\*\*5\*\* 🔵⚪/);
  assert.match(month, /\*\*30\*\* 🟢/);
  assert.match(month, /- \*\*Tue 10\.11\*\*\n  - 🔴 \*\*18:30\*\* Post 01\n  - 🔵 LinkedIn/);
});

test("week block: a 7-column table of the current week, today in brackets, one row per item", () => {
  const { week } = renderViews(PLAN, WED);
  assert.match(week, /\*\*Week Mon 02\.11 - Sun 08\.11\*\*/);
  assert.match(week, /\| Mon 02\.11 \| Tue 03\.11 \| \[Wed 04\.11\] \| Thu 05\.11 \| Fri 06\.11 \| Sat 07\.11 \| Sun 08\.11 \|/);
  assert.match(week, /\|   \| 🔵 LinkedIn \|   \| 🔵 LinkedIn \|   \|   \|   \|/);
  assert.match(week, /\|   \|   \|   \| ⚪ Head update \|   \|   \|   \|/);
});

test("headings with a colour emoji are still found", () => {
  const { month } = renderViews(PLAN.replace("## Daily Jobs", "## 🟦 Daily Jobs"), WED);
  assert.match(month, /\*\*5\*\* 🔵⚪/);
});

test("writePlanView replaces only the marker blocks and is stable", () => {
  const root = mkdtempSync(join(tmpdir(), "plan-view-"));
  writeFileSync(join(root, "plan.md"), PLAN);
  assert.equal(writePlanView(root, WED), true);
  const text = readFileSync(join(root, "plan.md"), "utf8");
  assert.doesNotMatch(text, /old (month|week)/);
  assert.match(text, /- \[monthly: end\] Reports/);
  assert.equal(writePlanView(root, WED), true);
  assert.equal(readFileSync(join(root, "plan.md"), "utf8"), text);
  writeFileSync(join(root, "plan.md"), "# Plan\n");
  assert.equal(writePlanView(root, WED), false);
});
