/*
 * ---metadata---
 * type: app-source
 * @description: MCP tool result helper: one pretty-printed JSON text block, the shape every rheingold tool returns. Pure.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a): moved out of server.ts text() so feature tools share it
 */

export function jsonResult(body: unknown): { content: Array<{ type: "text"; text: string }> } {
  return { content: [{ type: "text" as const, text: JSON.stringify(body, null, 2) }] };
}
