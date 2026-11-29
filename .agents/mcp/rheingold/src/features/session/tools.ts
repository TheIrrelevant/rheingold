/*
 * ---metadata---
 * type: app-source
 * @description: MCP tools session_begin, persona_select, session_end (names and schemas frozen, F6).
 * @layer: backend
 * @depends: @modelcontextprotocol/sdk, zod, kernel/ports.ts, kernel/tool-result.ts, features/session/logic/begin.ts, logic/close.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b): moved from server.ts
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult, type Clock } from "../../kernel/index.ts";
import { beginSession, selectPersona, type BeginSources, type HooksText, type Run } from "./logic/begin.ts";
import { sessionEnd, type NoteTimes } from "./logic/close.ts";

export interface SessionToolDeps {
  sources: BeginSources;
  run: Run;
  hooks: HooksText;
  times: NoteTimes;
  clock: Clock;
}

export function registerSessionTools(server: McpServer, deps: SessionToolDeps): void {
  server.tool(
    "session_begin",
    "Read workspace instructions, personas, skills, project MCP servers, and the session hook contract. Call this before any task work.",
    {
      provider: z.string().describe("Model provider family, such as grok or claude."),
      model: z.string().describe("Model id for this session."),
      memoryLoaded: z.boolean().optional().describe("True when MEMORY.md is already in context (Claude Code imports it via CLAUDE.md).")
    },
    async ({ provider, model, memoryLoaded }) => {
      return { content: [{ type: "text" as const, text: beginSession(deps.sources, deps.run, deps.hooks, provider, model, memoryLoaded) }] };
    }
  );

  server.tool(
    "persona_select",
    "Lock the session persona after the user chooses one. Call session_begin first.",
    {
      personaId: z.string().describe("Persona directory id, such as example-engineer.")
    },
    async ({ personaId }) => {
      try {
        return { content: [{ type: "text", text: selectPersona(deps.sources, deps.run, personaId) }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : "persona_select failed";
        return { content: [{ type: "text", text: message }], isError: true };
      }
    }
  );

  server.tool(
    "session_end",
    "Close the session. Blocks until today's experience lesson is recorded, and until a handoff note is written when work remains.",
    {
      remaining: z.boolean().describe("True when work is left for the next session. Then handoff_write must run first.")
    },
    async ({ remaining }) => {
      const result = sessionEnd(deps.times, deps.clock.now(), remaining);
      return { ...jsonResult(result), isError: !result.ok };
    }
  );
}
