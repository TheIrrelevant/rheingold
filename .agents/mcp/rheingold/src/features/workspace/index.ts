/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the workspace feature. Re-exports only.
 * @layer: surface
 * @depends: features/workspace/logic.ts, io/catalog.ts, io/registry.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
export {
  listPersonas, listProjectMcpServers, listSkillNames, listSkills, listWorkspaceTools, personaSkills, readPersonaIdentity, skillsByGroup,
  workspaceToolInfo
} from "./logic.ts";
export type { PersonaCard, SkillEntry, ToolRegistry, WorkspaceReader, WorkspaceTool } from "./logic.ts";
export { createWorkspaceReader } from "./io/catalog.ts";
export { createToolRegistry } from "./io/registry.ts";
export { registerWorkspaceTools } from "./tools.ts";
