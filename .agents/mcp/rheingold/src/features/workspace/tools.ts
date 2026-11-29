/*
 * ---metadata---
 * type: app-source
 * @description: MCP tool tool_info (name, text and schema frozen, F6): lists Tools/ or returns one TOOL.md; errors come back as an isError result.
 * @layer: backend
 * @depends: @modelcontextprotocol/sdk, zod, kernel/tool-result.ts, features/workspace/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult } from "../../kernel/index.ts";
import { listWorkspaceTools, workspaceToolInfo, type ToolRegistry } from "./logic.ts";

const reply = (body: unknown, isError = false) => ({ ...jsonResult(body), isError });

export function registerWorkspaceTools(server: McpServer, deps: { registry: ToolRegistry }): void {
  server.tool(
    "tool_info",
    "Workspace tools in Tools/ (third-party, kept unmodified): without id, list them; with id, return that tool's TOOL.md (purpose, owner persona, how to run, data folder, rules). Read it before using a tool.",
    { id: z.string().optional().describe("Tool folder id under Tools/, for example career-ops.") },
    async ({ id }) => {
      try {
        return reply(id ? workspaceToolInfo(deps.registry, id) : listWorkspaceTools(deps.registry));
      } catch (err) {
        return reply({ error: (err as Error).message }, true);
      }
    }
  );
}
