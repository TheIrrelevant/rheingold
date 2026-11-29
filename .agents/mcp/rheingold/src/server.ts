/*
 * ---metadata---
 * type: app-source
 * @description: Stdio MCP server that gates a workspace session on instructions and persona selection.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: root from infra (pilot S11a); earlier: session tools moved to the session plugin (pilot S7b); tool groups registered from TOOL_GROUPS in plugins.ts (pilot S6); spawn tools from features/spawn with Config paths (pilot S5b); agency, ideas and chess tools from their features with Config (pilot S5b); experience, handoff, plan and workspace tools from their features (S5a); earlier: tool_info for the Tools/ registry; earlier: plan_calendar_sync and calendar_read tools; earlier: handoff_write short-term text
 */
import { pathToFileURL } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { Ctx, Infra } from "./kernel/index.ts";
import { createConfig } from "./infra/config.ts";
import { createCalendarBridge, createClock, createFs, createHasher, createLog, createPaths, workspaceRoot } from "./infra/index.ts";
import { TOOL_GROUPS } from "./plugins.ts";

const root = workspaceRoot();
const server = new McpServer({ name: "rheingold", version: "0.1.0" });
const fs = createFs();
const paths = createPaths(root);
const clock = createClock();
const config = createConfig(root);

const ctx: Ctx = { config, paths, clock, hash: createHasher(), log: createLog() };
const io: Infra = { fs, calendar: createCalendarBridge(), load: (file) => import(pathToFileURL(file).href) };
for (const factory of TOOL_GROUPS) {
  await factory(ctx, io).register(server);
}

await server.connect(new StdioServerTransport());
