/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/catalog.ts in S11b): Shim: the workspace catalog (personas, skills, MEMORY, preferences, MCP list) moved to src/features/workspace (pilot S5a); workspaceRootFromModule stays here for the entries until they use infra/root.ts.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/workspace (pilot S5a); this file keeps the old root-based signatures until S11
 */
import { join } from "node:path";
import * as workspace from "../features/workspace/index.ts";
import type { PersonaCard, SkillEntry } from "../features/workspace/index.ts";
import { createFs, createPaths } from "../infra/index.ts";

export { frontmatterValue } from "../kernel/front-matter.ts";
export type { PersonaCard, SkillEntry } from "../features/workspace/index.ts";

const reader = (root: string) => workspace.createWorkspaceReader(createFs(), createPaths(root));

export function workspaceRootFromModule(moduleDir: string): string {
  return join(moduleDir, "..", "..", "..", "..");
}

export const listPersonas = (root: string): PersonaCard[] => workspace.listPersonas(reader(root));
export const readPersonaIdentity = (root: string, id: string): string => workspace.readPersonaIdentity(reader(root), id);
export const personaSkills = (root: string, id: string): { available: SkillEntry[]; missing: string[] } =>
  workspace.personaSkills(reader(root), id);
export const readMemory = (root: string): string => reader(root).memory();
/** the user's preferences (`USER-PREFERENCES.md`), sent by session_begin to every host; null when the file is missing. */
export const readPreferences = (root: string): string | null => reader(root).preferences();
export const listSkills = (root: string): SkillEntry[] => workspace.listSkills(reader(root));
export const listSkillNames = (root: string): string[] => workspace.listSkillNames(reader(root));
export const skillsByGroup = (root: string): Record<string, string[]> => workspace.skillsByGroup(reader(root));
export const listProjectMcpServers = (root: string): string[] => workspace.listProjectMcpServers(reader(root));
