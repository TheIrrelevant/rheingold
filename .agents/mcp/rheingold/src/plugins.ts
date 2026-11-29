/*
 * ---metadata---
 * type: app-source
 * @description: Plugin lists of the rheingold runtime (RULE.md 3, ADR 0009): TOOL_GROUPS in registration order, one line per plugin (// plugin:<id>), with the adapter wiring. Removing a line removes that tool group and nothing else. HOOK_RULES (ADR 0004) live in plugins/hooks.ts and are re-exported here.
 * @layer: entry
 * @depends: kernel/plugin.ts, features/comfy/index.ts, kernel/hook-rule.ts, hosts/index.ts, infra/index.ts, features/<name>/index.ts, features/example-app.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: comfy tool group (12f D3, ADR 0014); earlier: hook wiring moved to plugins/hooks.ts (12d); earlier: hookInfra and the session_begin hookRules source (pilot S11c); earlier: config-warning rule last, modeContextOf from the modes feature (pilot S10d); earlier: modes get the session persona port (pilot S10b); earlier: per-rule fail-open when a rule is built (pilot S10a); earlier: hookEngine (pilot S9e); earlier: HOOK_RULES over Config (pilot S9b); earlier: persona display names from Config (CP2 leak item 2); earlier: session tool group first, shared run state, begin sources and hooks text from Config (pilot S7b); earlier: create (pilot S6)
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { modeNames, type Ctx, type Infra, type PluginFactory, type ToolGroup, type ToolServer } from "./kernel/index.ts";
import * as agency from "./features/agency/index.ts";
import * as chess from "./features/chess/index.ts";
import * as comfy from "./features/comfy/index.ts";
import * as experience from "./features/experience/index.ts";
import * as handoff from "./features/handoff/index.ts";
import * as ideas from "./features/ideas/index.ts";
import * as plan from "./features/plan/index.ts";
import * as spawn from "./features/spawn/index.ts";
import * as workspace from "./features/workspace/index.ts";
import * as session from "./features/session/index.ts";
import { hookInfra, hookRules } from "./plugins/hooks.ts";

export { HOOK_RULES, hookEngine, hookInfra } from "./plugins/hooks.ts";

/** The features type their server as the SDK's McpServer; the kernel only knows the structural ToolServer. */
const mcp = (server: ToolServer) => server as unknown as McpServer;

/** The in-process session of this MCP server: session_begin / persona_select set it, handoff notes are stamped with it. */
const run = session.createRunState();

/** What session_begin and persona_select read, from the workspace, handoff and plan features. */
function beginSources(ctx: Ctx, io: Infra): session.BeginSources {
  const reader = workspace.createWorkspaceReader(io.fs, ctx.paths);
  return {
    personas: () => workspace.listPersonas(reader),
    skills: () => workspace.skillsByGroup(reader),
    workspaceTools: () => workspace.listWorkspaceTools(workspace.createToolRegistry(io.fs, ctx.paths)),
    mcpServers: () => workspace.listProjectMcpServers(reader),
    openHandoffs: () => handoff.listOpenHandoffs(handoff.createHandoffStore(io.fs, ctx.paths)),
    memory: () => reader.memory(),
    preferences: () => reader.preferences(),
    identity: (id) => workspace.readPersonaIdentity(reader, id),
    personaSkills: (id) => workspace.personaSkills(reader, id),
    plan: () => plan.readPlan(plan.createPlanStore(io.fs, ctx.paths), ctx.clock.now(), !ctx.config.flags.noCalendar, ctx.config.userName),
    calendar: (days) => plan.readCalendarEvents(io.calendar, days),
    hookRules: () => hookRules(ctx, hookInfra(ctx, io))
  };
}

const hooksText = (ctx: Ctx): session.HooksText => {
  const { layout } = ctx.config;
  return {
    userName: ctx.config.userName,
    profile: layout.profile,
    knowledge: layout.knowledge,
    archive: layout.brand.archive,
    reports: layout.brand.reports,
    ideas: layout.ideas,
    ideaTags: layout.ideaTags,
    spawnLog: layout.spawnLog,
    modeNames: modeNames(ctx.config)
  };
};

export const TOOL_GROUPS: PluginFactory<ToolGroup>[] = [
  (ctx, io) => ({
    id: "session",
    register: (s) =>
      session.registerSessionTools(mcp(s), { sources: beginSources(ctx, io), run, hooks: hooksText(ctx), times: session.createNoteTimes(io.fs, ctx.paths), clock: ctx.clock })
  }), // plugin:session
  (ctx, io) => ({ id: "experience", register: (s) => experience.registerExperienceTools(mcp(s), { store: experience.createExperienceStore(io.fs, ctx.paths), clock: ctx.clock }) }), // plugin:experience
  (ctx, io) => ({ id: "handoff", register: (s) => handoff.registerHandoffTools(mcp(s), { store: handoff.createHandoffStore(io.fs, ctx.paths), clock: ctx.clock, session: run.current }) }), // plugin:handoff
  (ctx, io) => ({ id: "plan", register: (s) => plan.registerPlanTools(mcp(s), { store: plan.createPlanStore(io.fs, ctx.paths), calendar: io.calendar, clock: ctx.clock, hash: ctx.hash }) }), // plugin:plan
  (ctx, io) => ({ id: "agency", register: (s) => agency.registerAgencyTools(mcp(s), { store: agency.createAgencyStore(io.fs, ctx.paths), config: ctx.config }) }), // plugin:agency
  (ctx, io) => ({ id: "ideas", register: (s) => ideas.registerIdeasTools(mcp(s), { store: ideas.createIdeaStore(io.fs, ctx.paths), layout: ctx.config.layout }) }), // plugin:ideas
  (ctx, io) => ({
    id: "spawn",
    register: (s) =>
      spawn.registerSpawnTools(mcp(s), {
        names: { userName: ctx.config.userName, knowledge: ctx.config.layout.knowledge },
        spawner: spawn.createPiSpawner(ctx.paths.root, spawn.createPersonaCheck(io.fs, ctx.paths)),
        log: spawn.createSpawnLog(io.fs, ctx.paths, ctx.config.layout.spawnLog, ctx.log),
        stop: spawn.createSpawnStop(io.fs, ctx.paths, ctx.config.layout.spawnStop),
        now: () => ctx.clock.now()
      })
  }), // plugin:spawn
  (ctx) => ({ id: "chess", register: (s) => chess.registerChessTools(mcp(s), { client: chess.createChessClient(), userName: ctx.config.userName }) }), // plugin:chess
  (ctx) => ({ id: "comfy", register: (s) => comfy.registerComfyTools(mcp(s), { comfy: comfy.createComfyPort({ root: ctx.paths.root, env: process.env }), paths: ctx.paths, userName: ctx.config.userName }) }), // plugin:comfy
  (ctx, io) => ({ id: "workspace", register: (s) => workspace.registerWorkspaceTools(mcp(s), { registry: workspace.createToolRegistry(io.fs, ctx.paths) }) }), // plugin:workspace
];
