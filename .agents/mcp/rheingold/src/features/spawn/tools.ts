/*
 * ---metadata---
 * type: app-source
 * @description: MCP tools spawn_agent, spawn_resume, spawn_models, spawn_status (names and schemas frozen, F6): children on Pi (OpenRouter :free models), every run logged, a charged run stops spawning; errors come back as isError results.
 * @layer: backend
 * @depends: @modelcontextprotocol/sdk, zod, kernel/tool-result.ts, features/spawn/logic/run.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b): moved from spawn-tools.ts
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult } from "../../kernel/index.ts";
import { resumeChild, spawnChild, type SpawnDeps } from "./logic/run.ts";

const reply = (body: unknown, isError = false) => ({ ...jsonResult(body), isError });

async function guarded(work: () => Promise<unknown>) {
  try {
    return reply(await work());
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : String(error) }, true);
  }
}

export function registerSpawnTools(server: McpServer, deps: SpawnDeps): void {
  const { spawner } = deps;

  server.tool(
    "spawn_agent",
    `Spawn a subagent in this workspace on Pi (OpenRouter :free models, default model ${spawner.defaultModel}); code and technical work only. It loads MEMORY.md, the persona, the hooks, and the rheingold MCP, runs the task, and reports back. Returns agentId for spawn_resume.`,
    {
      persona: z.string().describe("Persona id the child operates as, such as example-engineer."),
      task: z.string().describe("The full task. The child has no other context, so include paths, goals, and constraints."),
      model: z.string().optional().describe("Model id, alias, or name from spawn_models. Default: the provider's default."),
      mode: z.enum(["agent", "plan"]).optional().describe("agent edits and runs; plan only plans. Default agent."),
      parentSession: z.string().optional().describe("The parent session id, for the child's record.")
    },
    async (input) => guarded(() => spawnChild(deps, input))
  );

  server.tool(
    "spawn_resume",
    "Send a follow-up to a child agent from spawn_agent. The child keeps its earlier context.",
    {
      agentId: z.string().describe("agentId returned by spawn_agent."),
      message: z.string().describe("The follow-up instruction."),
      model: z.string().optional().describe(`Override the model. Default: the model the child was spawned with, else ${spawner.defaultModel}.`)
    },
    async ({ agentId, message, model }) => guarded(() => resumeChild(deps, agentId, message, model))
  );

  server.tool(
    "spawn_models",
    "List the models a child can use. included=true: an OpenRouter :free model; others bill credit and are refused.",
    {},
    async () => guarded(() => spawner.models())
  );

  server.tool(
    "spawn_status",
    "Show whether spawning can authenticate: the OpenRouter key for Pi.",
    {},
    async () => guarded(() => spawner.status())
  );
}
