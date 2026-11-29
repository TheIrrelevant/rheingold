/*
 * ---metadata---
 * type: app-source
 * @description: MCP tools handoff_write and handoff_read (names, texts and schemas frozen, F6); the session's model and persona come from the caller.
 * @layer: backend
 * @depends: @modelcontextprotocol/sdk, zod, kernel/tool-result.ts, features/handoff/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a): moved from server.ts
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult, type Clock } from "../../kernel/index.ts";
import { readHandoff, writeHandoff, type HandoffStore } from "./logic.ts";

export type HandoffDeps = {
  store: HandoffStore;
  clock: Clock;
  /** Model and persona of the running session, stamped into the note. */
  session: () => { model?: string; persona?: string };
};

export function registerHandoffTools(server: McpServer, deps: HandoffDeps): void {
  server.tool(
    "handoff_write",
    "Hand the project to the next session. Replaces the project's handoff with the current short-term state: what is mid-way and the next concrete step. Long-term goals and tracks belong in plan.md, not here. Write it so a session with an empty context can continue.",
    {
      project: z.string().describe("Project name, such as Example App."),
      session: z.string().describe("This session's id, from the session end protocol."),
      task: z.string().describe("The task the user gave, in their words."),
      done: z.array(z.string()).describe("Finished items, with commit or version where there is one."),
      remaining: z.array(z.string()).describe("Items left for the next session. Empty when the task is complete."),
      next: z.string().describe("The first concrete step for the next session."),
      links: z.array(z.string()).optional().describe("Plan files and documents the work follows, workspace-relative."),
      run: z.string().optional().describe("Where and how to run or check the work: paths, commands, ports."),
      notes: z.string().optional().describe("Decisions, warnings, and traps the next session must know.")
    },
    async (note) => jsonResult(writeHandoff(deps.store, deps.clock, { ...note, ...deps.session() }))
  );

  server.tool(
    "handoff_read",
    "Read the current handoff of a project before continuing its work.",
    {
      project: z.string()
    },
    async ({ project }) => jsonResult(readHandoff(deps.store, project))
  );
}
