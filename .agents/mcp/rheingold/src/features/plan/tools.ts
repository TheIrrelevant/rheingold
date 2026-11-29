/*
 * ---metadata---
 * type: app-source
 * @description: MCP tools plan_calendar_sync and calendar_read (names, texts and schemas frozen, F6); ports come from the caller.
 * @layer: backend
 * @depends: @modelcontextprotocol/sdk, zod, kernel/tool-result.ts, features/plan/logic/sync.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult } from "../../kernel/index.ts";
import { readCalendarEvents, syncPlanCalendar, type SyncDeps } from "./logic/sync.ts";

export function registerPlanTools(server: McpServer, deps: SyncDeps): void {
  server.tool(
    "plan_calendar_sync",
    "Write plan.md into the macOS calendar named in its front matter (calendar:): recurring items as repeating all-day events, Now items with a due date on that day. Only events tagged rheingold:<id> are created or removed; the user's own events are never touched. Call after every plan.md change.",
    {},
    async () => jsonResult(syncPlanCalendar(deps))
  );

  server.tool(
    "calendar_read",
    "Read the user's macOS calendar events (all calendars) from today for the given number of days.",
    { days: z.number().int().min(1).max(31).optional().describe("Days from today, default 3.") },
    async ({ days }) => jsonResult(readCalendarEvents(deps.calendar, days ?? 3))
  );
}
