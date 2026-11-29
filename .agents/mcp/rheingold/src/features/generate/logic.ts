/*
 * ---metadata---
 * type: app-source
 * @description: Generation gate logic (ADR 0014): the list of asset-generating tools (Krea, Blender, Adobe generative fill, ComfyUI), name matching across hosts (mcp__<server>__<tool>, Cursor MCP:<tool>), the per-turn "go generate" approval from the user's own prompt and the verdict for a generation call. Pure over SessionPort.
 * @layer: business
 * @depends: kernel/ports.ts, kernel/types.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D1, ADR 0014)
 */
import type { SessionPort, Verdict } from "../../kernel/index.ts";

/** One line per tool family: server name pattern and tool name pattern. Adding a generator is one line. */
export const GENERATION_TOOLS: readonly (readonly [server: RegExp, tool: RegExp])[] = [
  [/^krea/, /^(generate_\w+|enhance_\w+|remove_background|swap_video|ad_studio_generate_ad|drama_studio_shoot_units|execute_node_app|export_motion_mp4)$/],
  [/^blender$/, /^generate_\w+$/],
  [/adobe/i, /^image_(generative_expand|fill_area)$/],
  [/^rheingold$/, /^comfy_generate$/]
];

/** The approval phrase, read only from the user's own text. */
const GO = /\bgo\s+generate\b/i;

/** Server and tool of an MCP tool name: `mcp__<server>__<tool>` (Claude, Codex, Pi) or `MCP:<tool>` (Cursor, no server). */
export function mcpParts(name: string): { server?: string; tool: string } | undefined {
  const full = /^mcp__(.+?)__(.+)$/.exec(name);
  if (full) return { server: full[1], tool: full[2] };
  const cursor = /^MCP:(.+)$/.exec(name);
  return cursor ? { tool: cursor[1] } : undefined;
}

/** True for a generation tool; a Cursor name has no server, so its tool name alone decides. */
export function isGenerationTool(name: string): boolean {
  const parts = mcpParts(name);
  if (!parts) return false;
  return GENERATION_TOOLS.some(([server, tool]) => tool.test(parts.tool) && (parts.server === undefined || server.test(parts.server)));
}

/** User prompt: "go generate" opens generation for this turn; every other prompt closes it. Children never open it. */
export function onGeneratePrompt(session: SessionPort, userName: string, id: string, prompt: string): string | undefined {
  const state = session.read(id);
  const open = !state.child && GO.test(prompt);
  if (open !== Boolean(state.generateApproved)) session.patch(id, "generate", "generateApproved", open);
  return open ? `Generation is open for this turn only (${userName} wrote "go generate"). Generate only what ${userName} approved.` : undefined;
}

export function checkGenerate(session: SessionPort, userName: string, id: string, tool: string): Verdict {
  if (!isGenerationTool(tool) || session.read(id).generateApproved === true) return { allow: true };
  return {
    allow: false,
    reason: `${tool} generates assets and spends credits or GPU time: ask ${userName} first with what you will generate, the model and the cost; it runs only in a turn where ${userName} writes "go generate" in their own message (ADR 0014).`
  };
}
