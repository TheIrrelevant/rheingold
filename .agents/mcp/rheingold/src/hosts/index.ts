/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the hosts module (edit snapshot since S7a, reply formats since S8a, Codex rewrite since S8b, Pi rewrite since S8c, the ordered rule engine since S9a). Re-exports only.
 * @layer: surface
 * @depends: hosts/snapshot.ts, hosts/reply.ts, hosts/codex.ts, hosts/pi.ts, hosts/engine.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: traceLine (MCP close-out B1); earlier: rule engine (pilot S9a); earlier: Pi rewrite (pilot S8c); earlier: Codex rewrite (pilot S8b); earlier: reply formats (pilot S8a); earlier: create (pilot S7a)
 */
export { createEditSnapshot } from "./snapshot.ts";
export { isDuplicateRun, reply, traceLine } from "./reply.ts";
export { fromCodex, parsePatch } from "./codex.ts";
export { applyPiEdits, fromPi, piEdits } from "./pi.ts";
export { runHook, sessionOf, targetPath, type EngineDeps } from "./engine.ts";
