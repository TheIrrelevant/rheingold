/*
 * ---metadata---
 * type: app-source
 * @description: ChessPort adapter over the @rheingold/chess ChessClient (the only file that imports the package).
 * @layer: external
 * @depends: @rheingold/chess, features/chess/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: ChessClient assigned to ChessPort without a cast (close-out C3); earlier: create (pilot S5b)
 */
import { ChessClient } from "@rheingold/chess";
import type { ChessPort } from "./logic.ts";

export function createChessClient(): ChessPort {
  // Structural match, no cast: ChessClient.newGame takes a wider color (string) than the port.
  const client: ChessPort = new ChessClient();
  return client;
}
