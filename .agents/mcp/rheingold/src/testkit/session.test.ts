/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/session.ts in S11b): Shim: session_begin / persona_select payloads moved to src/features/session/logic/begin.ts (pilot S7b); the server registers them through the session plugin. Keeps the old root-based API and its own run state for catalog.test.ts, with the legacy fixed hooks text (equal to the workspace config), until S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: legacy mode names (CP2 leak item 2); earlier: bodies moved to features/session
 */
import * as session from "../features/session/index.ts";
import { listPersonas, listProjectMcpServers, personaSkills, readMemory, readPersonaIdentity, readPreferences, skillsByGroup } from "./catalog.test.ts";
import { readCalendar } from "./calendar.test.ts";
import { listOpenHandoffs } from "./handoff.test.ts";
import { readPlan } from "./plan.test.ts";
import { listWorkspaceTools } from "./workspace-tools.test.ts";

/** Legacy fixed values until S9 / S11. */
export const LEGACY_HOOKS: session.HooksText = {
  userName: "the user",
  profile: "VAULT/1-Profile",
  knowledge: "VAULT",
  archive: "5-Archive",
  reports: "4-Reports",
  ideas: "VAULT/2-Ideas",
  ideaTags: 5,
  spawnLog: "VAULT/3-Agency/spawn-log.md",
  modeNames: { agency: "Lizzy", creative: "Maximilian", pennybacker: "Pennybacker" }
};

const run = session.createRunState();

const sources = (root: string): session.BeginSources => ({
  personas: () => listPersonas(root),
  skills: () => skillsByGroup(root),
  workspaceTools: () => listWorkspaceTools(root),
  mcpServers: () => listProjectMcpServers(root),
  openHandoffs: () => listOpenHandoffs(root),
  memory: () => readMemory(root),
  preferences: () => readPreferences(root),
  identity: (id) => readPersonaIdentity(root, id),
  personaSkills: (id) => personaSkills(root, id),
  plan: () => readPlan(root),
  calendar: (days) => readCalendar(days),
  hookRules: () => []
});

/** Model and persona of the running session, stamped onto handoff notes. */
export const currentSession = (): { model?: string; persona?: string } => run.current();

export const resetSession = (): void => run.reset();

export const beginSession = (root: string, provider: string, model: string, memoryLoaded = false): string =>
  session.beginSession(sources(root), run, LEGACY_HOOKS, provider, model, memoryLoaded);

export const selectPersona = (root: string, personaId: string): string => session.selectPersona(sources(root), run, personaId);
