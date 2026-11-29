/*
 * ---metadata---
 * type: app-source
 * @description: ChildMarker over the @rheingold/spawn persona marker parser (the only session file that imports the package).
 * @layer: external
 * @depends: @rheingold/spawn, features/session/logic/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b)
 */
import { parsePersonaMarker } from "@rheingold/spawn";
import type { ChildMarker } from "./logic/ports.ts";

export function createChildMarker(): ChildMarker {
  return { parse: (prompt) => parsePersonaMarker(prompt) };
}
