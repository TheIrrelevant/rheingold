/*
 * ---metadata---
 * type: test
 * @description: Plan use cases on the in-memory Fs, a fixed clock and a recording calendar: readPlan (missing file note, view refresh on or off), refreshPlanView, plan_calendar_sync (front matter calendar, items, refreshed view), calendar_read shaping.
 * @depends: features/plan/index.ts, infra/fakes.ts, infra/paths.ts, infra/clock.ts, infra/hash.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Calendar } from "../../kernel/index.ts";
import { fixedClock } from "../../infra/clock.ts";
import { memoryFs } from "../../infra/fakes.ts";
import { createHasher } from "../../infra/hash.ts";
import { createPaths } from "../../infra/paths.ts";
import { createPlanStore, readCalendarEvents, readPlan, refreshPlanView, syncPlanCalendar } from "./index.ts";

const PLAN = [
  "---",
  "calendar: Work",
  "---",
  "## Daily Jobs",
  "<!-- calendar-view:week:start -->",
  "old",
  "<!-- calendar-view:week:end -->",
  "- [daily] Water the plants",
  ""
].join("\n");
const day = new Date(2026, 10, 29, 9, 0, 0);

function recorder(result: Record<string, unknown> = { ok: true, created: 1 }) {
  const calls: unknown[][] = [];
  const calendar: Calendar = {
    read: (days) => (calls.push(["read", days]), { ok: true, events: [{ title: "x" }] }),
    sync: (name, json) => (calls.push(["sync", name, JSON.parse(json).items.length]), result)
  };
  return { calendar, calls };
}

test("readPlan: a note when plan.md is missing; views refresh only when asked", () => {
  const empty = createPlanStore(memoryFs({ "/ws/x.md": "" }), createPaths("/ws"));
  assert.equal(readPlan(empty, day, true, "the user").exists, false);
  const fs = memoryFs({ "/ws/plan.md": PLAN });
  const store = createPlanStore(fs, createPaths("/ws"));
  assert.equal(readPlan(store, day, false, "the user").text, PLAN);
  const payload = readPlan(store, day, true, "the user");
  assert.equal(payload.exists, true);
  assert.equal(payload.recurring.due.length, 1);
  assert.doesNotMatch(fs.read("/ws/plan.md") ?? "", /\nold\n/);
  assert.equal(refreshPlanView(store, day), true);
});

test("plan_calendar_sync: items go to the front matter calendar, the view is refreshed", () => {
  const fs = memoryFs({ "/ws/plan.md": PLAN });
  const { calendar, calls } = recorder();
  const out = syncPlanCalendar({ store: createPlanStore(fs, createPaths("/ws")), calendar, clock: fixedClock(day), hash: createHasher() });
  assert.deepEqual(calls, [["sync", "Work", 1]]);
  assert.equal(out.view, true);
  assert.equal(out.created, 1);
  assert.deepEqual(out.items, ["2026-11-29 Water the plants"]);
  const missing = syncPlanCalendar({ store: createPlanStore(memoryFs(), createPaths("/ws")), calendar, clock: fixedClock(day), hash: createHasher() });
  assert.deepEqual(missing, { ok: false, error: "plan.md is missing" });
});

test("calendar_read shapes the bridge result", () => {
  assert.deepEqual(readCalendarEvents(recorder().calendar, 3), { ok: true, days: 3, events: [{ title: "x" }] });
  const off: Calendar = { read: () => ({ ok: false, error: "off" }), sync: () => ({}) };
  assert.deepEqual(readCalendarEvents(off, 2), { ok: false, days: 2, events: [], error: "off" });
});
