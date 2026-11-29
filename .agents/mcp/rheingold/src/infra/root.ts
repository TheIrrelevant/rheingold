/*
 * ---metadata---
 * type: app-source
 * @description: Workspace root and package folder from this module's own location (F11): src/infra -> src -> rheingold -> mcp -> .agents -> workspace. The only place that computes the depth.
 * @layer: infra
 * @depends: node:path, node:url
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** The rheingold package folder (`.agents/mcp/rheingold`). */
export function packageDir(): string {
  return join(here, "..", "..");
}

/** The workspace root (same value as catalog.ts workspaceRootFromModule(src)). */
export function workspaceRoot(): string {
  return join(packageDir(), "..", "..", "..");
}
