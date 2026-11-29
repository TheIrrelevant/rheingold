/*
 * ---metadata---
 * type: app-source
 * @description: Pure game model on chess.js, the only file that imports it (AGENTS.md ## Pure): new game, legal move for a player, board view (FEN, SAN, dests, result), PGN, and the position helpers the review uses (positions, sanOf, isMate).
 * @depends: chess.js
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: positions, sanOf, isMate moved here from review.ts so chess.js has one importer (rheingold close-out C3); earlier: create
 */
import { Chess } from "chess.js";

export type Player = "master" | "raul";
export type Color = "white" | "black";

export type Game = {
  id: string;
  masterColor: Color;
  elo: number;
  autoplay: boolean;
  moves: string[];
  comment: string;
  result: string | null;
  startedAt: string;
  updatedAt: string;
};

export type View = {
  id: string;
  fen: string;
  masterColor: Color;
  elo: number;
  autoplay: boolean;
  turn: Color;
  toMove: Player | null;
  lastMove: [string, string] | null;
  check: boolean;
  san: string[];
  dests: Record<string, string[]>;
  comment: string;
  result: string | null;
  updatedAt: string;
};

export function newGame(masterColor: Color, elo: number, autoplay = true, now = new Date()): Game {
  const stamp = now.toISOString();
  const id = stamp.replace(/[-:]/g, "").slice(0, 15);
  return { id, masterColor, elo, autoplay, moves: [], comment: "", result: null, startedAt: stamp, updatedAt: stamp };
}

export function replay(moves: string[]): Chess {
  const chess = new Chess();
  for (const uci of moves) chess.move(toMove(uci));
  return chess;
}

function toMove(uci: string) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" };
}

function colorOf(c: "w" | "b"): Color {
  return c === "w" ? "white" : "black";
}

function resultOf(chess: Chess): string | null {
  if (chess.isCheckmate()) return chess.turn() === "w" ? "0-1" : "1-0";
  if (chess.isDraw() || chess.isStalemate()) return "1/2-1/2";
  return null;
}

export function playerToMove(game: Game, chess = replay(game.moves)): Player | null {
  if (game.result) return null;
  return colorOf(chess.turn()) === game.masterColor ? "master" : "raul";
}

/** Apply a UCI move for a player. Throws on wrong turn or an illegal move. */
export function applyMove(game: Game, uci: string, by: Player, now = new Date()): Game {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw new Error(`not a UCI move: ${uci}`);
  const chess = replay(game.moves);
  const toMovePlayer = playerToMove(game, chess);
  if (toMovePlayer !== by) throw new Error(game.result ? "game is over" : `not ${by}'s turn`);
  try {
    chess.move(toMove(uci));
  } catch {
    throw new Error(`illegal move: ${uci}`);
  }
  const last = chess.history({ verbose: true }).at(-1)!;
  const played = last.from + last.to + (last.promotion ?? "");
  return { ...game, moves: [...game.moves, played], result: resultOf(chess), updatedAt: now.toISOString() };
}

export function resign(game: Game, by: Player, now = new Date()): Game {
  if (game.result) return game;
  const loser = by === "master" ? game.masterColor : game.masterColor === "white" ? "black" : "white";
  return { ...game, result: loser === "white" ? "0-1" : "1-0", updatedAt: now.toISOString() };
}

export function view(game: Game): View {
  const chess = replay(game.moves);
  const hist = chess.history({ verbose: true });
  const last = hist.at(-1);
  const dests: Record<string, string[]> = {};
  if (!game.result) {
    for (const m of chess.moves({ verbose: true })) (dests[m.from] ??= []).push(m.to);
  }
  return {
    id: game.id,
    fen: chess.fen(),
    masterColor: game.masterColor,
    elo: game.elo,
    autoplay: game.autoplay,
    turn: colorOf(chess.turn()),
    toMove: playerToMove(game, chess),
    lastMove: last ? [last.from, last.to] : null,
    check: chess.inCheck(),
    san: hist.map((m) => m.san),
    dests,
    comment: game.comment,
    result: game.result,
    updatedAt: game.updatedAt,
  };
}

export function pgn(game: Game): string {
  const chess = replay(game.moves);
  const white = game.masterColor === "white" ? "the user" : `Raul (${game.elo})`;
  const black = game.masterColor === "black" ? "the user" : `Raul (${game.elo})`;
  chess.setHeader("Event", "Raul training game");
  chess.setHeader("Date", game.startedAt.slice(0, 10).replace(/-/g, "."));
  chess.setHeader("White", white);
  chess.setHeader("Black", black);
  chess.setHeader("Result", game.result ?? "*");
  return chess.pgn();
}

/** FEN after each ply (start position first) and the SAN of each move. */
export function positions(moves: string[]): { fens: string[]; sans: string[] } {
  const chess = new Chess();
  const fens = [chess.fen()];
  const sans: string[] = [];
  for (const uci of moves) {
    sans.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" }).san);
    fens.push(chess.fen());
  }
  return { fens, sans };
}

/** SAN of a UCI move in a position, or the UCI itself when it is not legal there. */
export function sanOf(fen: string, uci: string): string {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" }).san;
  } catch {
    return uci;
  }
}

export const isMate = (fen: string): boolean => new Chess(fen).isCheckmate();
