/*
 * ---metadata---
 * type: app-source
 * @description: Chess feature port: the board server client the chess tools drive (new game, state, move, comment, evaluation, review).
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b): port for the @rheingold/chess client
 */

export interface ChessPort {
  readonly url: string;
  newGame(options: { color?: "white" | "black"; elo?: number; autoplay?: boolean }): Promise<unknown>;
  state(): Promise<unknown>;
  move(uci: string, comment?: string): Promise<unknown>;
  comment(text: string): Promise<unknown>;
  evaluate(depth?: number): Promise<unknown>;
  review(depth?: number): Promise<unknown>;
}
