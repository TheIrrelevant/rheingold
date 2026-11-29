/*
 * ---metadata---
 * type: app-source
 * @description: MCP tools experience_search and experience_add (names, texts and schemas frozen, F6); ports come from the caller.
 * @layer: backend
 * @depends: @modelcontextprotocol/sdk, zod, kernel/tool-result.ts, features/experience/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a): moved from server.ts
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult, type Clock } from "../../kernel/index.ts";
import { addExperience, searchExperience, type ExperienceStore } from "./logic.ts";

export type ExperienceDeps = { store: ExperienceStore; clock: Clock };

export function registerExperienceTools(server: McpServer, deps: ExperienceDeps): void {
  server.tool(
    "experience_search",
    "Search Do and Do Not lessons. Use this instead of reading a whole experience file.",
    {
      query: z.string().describe("Task words, such as camera exposure."),
      project: z.string().optional().describe("Project name, such as Example Studio.")
    },
    async ({ query, project }) => jsonResult({ hits: searchExperience(deps.store, query, project ?? "") })
  );

  server.tool(
    "experience_add",
    "Record one short Do or Do Not lesson without appending to a long experience file.",
    {
      project: z.string(),
      kind: z.enum(["do", "do-not"]),
      lesson: z.string()
    },
    async ({ project, kind, lesson }) => jsonResult({ file: addExperience(deps.store, deps.clock, project, kind, lesson) })
  );
}
