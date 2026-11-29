/*
 * ---metadata---
 * type: app-source
 * @description: Post-game review: engine score per position, the user's centipawn loss per move, the three critical moments with the better move.
 * @depends: src/engine.ts, src/game.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: chess.js only through game.ts helpers (rheingold close-out C3); earlier: create
 */
import type { Engine, Line } from "./engine.ts";
import { type Game, isMate, pgn, positions, sanOf } from "./game.ts";

export type Moment = {
  ply: number;
  moveNumber: string;
  played: string;
  better: string;
  loss: number;
  evalBefore: number;
  evalAfter: number;
};

export type Review = { pgn: string; result: string | null; moments: Moment[]; averageLoss: number };

/** Score in centipawns for the side to move; mate is mapped to a large number. */
export function lineScore(line: Line | undefined, terminalMated: boolean): number {
  if (!line) return terminalMated ? -10000 : 0;
  if (line.mate !== null) return Math.sign(line.mate || -1) * (10000 - Math.abs(line.mate) * 10);
  return line.cp ?? 0;
}

export async function reviewGame(game: Game, engine: Engine, depth = 10): Promise<Review> {
  const { fens, sans } = positions(game.moves);
  const scores: number[] = [];
  const bests: string[] = [];
  for (const fen of fens) {
    const lines = await engine.analyse(fen, depth, 1);
    scores.push(lineScore(lines[0], isMate(fen)));
    bests.push(lines[0]?.uci ?? "");
  }
  const masterIsWhite = game.masterColor === "white";
  const moments: Moment[] = [];
  for (let ply = 0; ply < game.moves.length; ply++) {
    const whiteMoved = ply % 2 === 0;
    if (whiteMoved !== masterIsWhite) continue;
    const before = scores[ply];
    const after = -scores[ply + 1];
    const clamp = (n: number) => Math.max(-1500, Math.min(1500, n));
    const loss = Math.max(0, clamp(before) - clamp(after));
    const num = Math.floor(ply / 2) + 1;
    moments.push({
      ply,
      moveNumber: whiteMoved ? `${num}.` : `${num}...`,
      played: sans[ply],
      better: bests[ply] ? sanOf(fens[ply], bests[ply]) : "",
      loss,
      evalBefore: before,
      evalAfter: after,
    });
  }
  const averageLoss = moments.length ? Math.round(moments.reduce((s, m) => s + m.loss, 0) / moments.length) : 0;
  const critical = [...moments].filter((m) => m.loss >= 50 && m.better !== m.played).sort((a, b) => b.loss - a.loss).slice(0, 3);
  return { pgn: pgn(game), result: game.result, moments: critical.sort((a, b) => a.ply - b.ply), averageLoss };
}
