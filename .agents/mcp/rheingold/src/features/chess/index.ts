/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the chess feature. Re-exports only.
 * @layer: surface
 * @depends: features/chess/logic.ts, external.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b)
 */
export type { ChessPort } from "./logic.ts";
export { createChessClient } from "./external.ts";
export { registerChessTools } from "./tools.ts";
