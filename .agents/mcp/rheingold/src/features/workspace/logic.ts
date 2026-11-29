/*
 * ---metadata---
 * type: app-source
 * @description: Workspace catalog use cases: persona cards, persona identity, skills (all, by group, per persona with missing ones), MEMORY and preferences, project MCP server names, the Tools/ registry. Pure over the WorkspaceReader and ToolRegistry ports; same results as the old catalog.ts and workspace-tools.ts.
 * @layer: business
 * @depends: kernel/front-matter.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a): moved from catalog.ts and workspace-tools.ts, IO behind ports
 */
import { frontmatterValue } from "../../kernel/index.ts";

export interface PersonaCard {
  id: string;
  description: string;
  triggers: string;
}

export interface SkillEntry {
  /** The skill id from its frontmatter `name`. */
  name: string;
  /** Owner folder: a persona id, or a tool (blender, krea, cursor). */
  group: string;
  /** Workspace-relative path of SKILL.md. */
  path: string;
}

export interface WorkspaceTool {
  id: string;
  description: string;
  owner: string;
  manifest: string;
}

/** Read-only access to the workspace's own files (personas, skills, MEMORY.md, preferences, MCP list). */
export interface WorkspaceReader {
  /** Persona folders that hold an identity.md, in listing order. */
  personaIds(): string[];
  identity(id: string): string | undefined;
  /** Every `.agents/skills/<group>/<skill>/SKILL.md`, with the first 600 characters. */
  skillFiles(): Array<{ group: string; skill: string; head: string }>;
  memory(): string;
  preferences(): string | null;
  mcpServersJson(): string;
}

/** Tools/<id>/ folders with a TOOL.md manifest. */
export interface ToolRegistry {
  tools(): Array<{ id: string; manifest: string; text: string }>;
}

export function listPersonas(reader: WorkspaceReader): PersonaCard[] {
  return reader
    .personaIds()
    .sort()
    .map((id) => {
      const head = (reader.identity(id) ?? "").slice(0, 800);
      return { id, description: frontmatterValue(head, "description"), triggers: frontmatterValue(head, "triggers") };
    });
}

export function readPersonaIdentity(reader: WorkspaceReader, id: string): string {
  const text = /^[a-z0-9-]+$/.test(id) ? reader.identity(id) : undefined;
  if (text === undefined) {
    throw new Error(`Unknown persona: ${id}`);
  }
  return text;
}

/** Skills live at `.agents/skills/<group>/<skill>/SKILL.md`; group is a persona id or a tool. */
export function listSkills(reader: WorkspaceReader): SkillEntry[] {
  return reader
    .skillFiles()
    .map(({ group, skill, head }) => ({
      name: frontmatterValue(head, "name") || skill,
      group,
      path: `.agents/skills/${group}/${skill}/SKILL.md`
    }))
    .sort((left, right) => left.group.localeCompare(right.group) || left.name.localeCompare(right.name));
}

/** Skills a persona names in its capability table plus every skill in its own folder, split by presence. */
export function personaSkills(reader: WorkspaceReader, id: string): { available: SkillEntry[]; missing: string[] } {
  const identity = readPersonaIdentity(reader, id);
  const installed = listSkills(reader);
  const named = [...identity.matchAll(/\|\s*`([a-z0-9-]+)`\s*\|/g)].map((match) => match[1]);
  const wanted = [...new Set([...named, ...installed.filter((skill) => skill.group === id).map((skill) => skill.name)])];
  return {
    available: installed.filter((skill) => wanted.includes(skill.name)),
    missing: wanted.filter((name) => !installed.some((skill) => skill.name === name))
  };
}

export function listSkillNames(reader: WorkspaceReader): string[] {
  return listSkills(reader).map((skill) => skill.name).sort();
}

/** Skill names per group, for the session_begin payload. */
export function skillsByGroup(reader: WorkspaceReader): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  for (const skill of listSkills(reader)) {
    (groups[skill.group] ??= []).push(skill.name);
  }
  return groups;
}

export function listProjectMcpServers(reader: WorkspaceReader): string[] {
  const parsed = JSON.parse(reader.mcpServersJson()) as { mcpServers?: Record<string, unknown> };
  return Object.keys(parsed.mcpServers ?? {}).sort();
}

function field(text: string, key: string): string {
  const match = text.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
  return match ? match[1].trim() : "";
}

/** Every Tools/<id>/ folder with a TOOL.md manifest is a workspace tool. */
export function listWorkspaceTools(registry: ToolRegistry): WorkspaceTool[] {
  return registry.tools().map(({ id, manifest, text }) => ({ id, description: field(text, "description"), owner: field(text, "owner"), manifest }));
}

/** The full TOOL.md of one tool, or an error naming the known ids. */
export function workspaceToolInfo(registry: ToolRegistry, id: string): { id: string; manifest: string; text: string } {
  const tools = registry.tools();
  const tool = tools.find((entry) => entry.id === id);
  if (!tool) {
    const known = tools.map((entry) => entry.id).join(", ") || "none";
    throw new Error(`Unknown tool "${id}". Known tools: ${known}.`);
  }
  return { id, manifest: tool.manifest, text: tool.text };
}
