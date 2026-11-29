/*
 * ---metadata---
 * type: test
 * @description: Workspace catalog use cases on the in-memory Fs: persona cards sorted, identity guard, skills with front matter names and groups, persona skills with missing ones, MCP server names, Tools/ registry and tool_info errors.
 * @depends: features/workspace/index.ts, infra/fakes.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryFs } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import * as ws from "./index.ts";

const fs = memoryFs({
  "/ws/.agents/personas/zed/identity.md": "---\ndescription: Last\ntriggers: [Z]\n---\n",
  "/ws/.agents/personas/amy/identity.md": "---\ndescription: \"Engineer\"\ntriggers: [DS]\n---\n| `code-review` |\n| `ghost` |\n",
  "/ws/.agents/personas/empty/notes.md": "x",
  "/ws/.agents/skills/amy/code-review/SKILL.md": "---\nname: code-review\n---\n",
  "/ws/.agents/skills/amy/quick/SKILL.md": "---\ntitle: none\n---\n",
  "/ws/.agents/skills/tool/blend/SKILL.md": "---\nname: 'blender-x'\n---\n",
  "/ws/.cursor/mcp.json": '{"mcpServers":{"b":{},"a":{}}}',
  "/ws/MEMORY.md": "memory",
  "/ws/Tools/TOOLS.md": "registry",
  "/ws/Tools/kit/TOOL.md": "---\ndescription: A kit\nowner: amy\n---\n",
  "/ws/Tools/kit-data/x.json": "{}"
});
const reader = ws.createWorkspaceReader(fs, createPaths("/ws"));
const registry = ws.createToolRegistry(fs, createPaths("/ws"));

test("personas: only folders with identity.md, sorted, front matter values unquoted", () => {
  assert.deepEqual(ws.listPersonas(reader), [
    { id: "amy", description: "Engineer", triggers: "[DS]" },
    { id: "zed", description: "Last", triggers: "[Z]" }
  ]);
  assert.throws(() => ws.readPersonaIdentity(reader, "../x"), /Unknown persona/);
  assert.throws(() => ws.readPersonaIdentity(reader, "nobody"), /Unknown persona/);
});

test("skills: names, groups, per-persona availability", () => {
  assert.deepEqual(ws.listSkills(reader).map((s) => `${s.group}/${s.name}`), ["amy/code-review", "amy/quick", "tool/blender-x"]);
  assert.deepEqual(ws.skillsByGroup(reader), { amy: ["code-review", "quick"], tool: ["blender-x"] });
  const amy = ws.personaSkills(reader, "amy");
  assert.deepEqual(amy.available.map((s) => s.name), ["code-review", "quick"]);
  assert.deepEqual(amy.missing, ["ghost"]);
  assert.equal(amy.available[0].path, ".agents/skills/amy/code-review/SKILL.md");
});

test("memory, preferences, MCP names and the Tools/ registry", () => {
  assert.equal(reader.memory(), "memory");
  assert.equal(reader.preferences(), null);
  assert.deepEqual(ws.listProjectMcpServers(reader), ["a", "b"]);
  assert.deepEqual(ws.listWorkspaceTools(registry), [{ id: "kit", description: "A kit", owner: "amy", manifest: "Tools/kit/TOOL.md" }]);
  assert.match(ws.workspaceToolInfo(registry, "kit").text, /owner: amy/);
  assert.throws(() => ws.workspaceToolInfo(registry, "nope"), /Unknown tool "nope". Known tools: kit\./);
});
