/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the pings feature. Re-exports only.
 * @layer: surface
 * @depends: features/pings/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b)
 */
export { pingCategory, pingReply, pingScript, type PingHost } from "./logic.ts";
