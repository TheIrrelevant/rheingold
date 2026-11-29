/*
 * ---metadata---
 * type: app-source
 * @description: Chess service: current game, the user's and Raul's moves, autoplay of Raul's reply at the set Elo, comment, eval, review.
 * @depends: src/game.ts, src/store.ts, src/engine.ts, src/review.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: comment takes now like the game functions (rheingold close-out C3); earlier: create
 */
import { type Engine, type Line } from "./engine.ts";
import { type Color, type Game, type Player, applyMove, newGame, replay, resign, view } from "./game.ts";
import { reviewGame } from "./review.ts";
import type { Store } from "./store.ts";

export type NewGameInput = { color?: Color; elo?: number; autoplay?: boolean };

export class ChessService {
  private pending: Promise<void> = Promise.resolve();
  private store: Store;
  private engine: Engine;
  private replyDelayMs: number;

  constructor(store: Store, engine: Engine, replyDelayMs = 350) {
    this.store = store;
    this.engine = engine;
    this.replyDelayMs = replyDelayMs;
  }

  private current(): Game {
    const g = this.store.load();
    if (!g) throw new Error("no game; start one with chess_new");
    return g;
  }

  state() {
    const g = this.store.load();
    return g ? view(g) : null;
  }

  start(input: NewGameInput = {}) {
    const game = newGame(input.color ?? "white", input.elo ?? 3000, input.autoplay ?? true);
    this.store.save(game);
    this.scheduleReply();
    return view(game);
  }

  move(uci: string, by: Player, comment?: string) {
    let game = applyMove(this.current(), uci, by);
    if (comment !== undefined) game = { ...game, comment };
    else if (by === "master") game = { ...game, comment: "" };
    this.store.save(game);
    if (by === "master") this.scheduleReply();
    return view(game);
  }

  comment(text: string, now = new Date()) {
    const game = { ...this.current(), comment: text, updatedAt: now.toISOString() };
    return view(this.store.save(game));
  }

  resign(by: Player) {
    return view(this.store.save(resign(this.current(), by)));
  }

  async evaluate(depth = 12): Promise<{ fen: string; lines: (Line & { san: string })[] }> {
    const fen = view(this.current()).fen;
    const lines = await this.engine.analyse(fen, depth, 3);
    return { fen, lines: lines.map((l) => ({ ...l, san: sanLine(this.current().moves, l.pv) })) };
  }

  review(depth = 10) {
    return reviewGame(this.current(), this.engine, depth);
  }

  /** Resolves when any queued autoplay reply is done (tests and tools wait on it). */
  settled(): Promise<void> {
    return this.pending;
  }

  private scheduleReply() {
    this.pending = this.pending.then(() => this.autoplay()).catch(() => undefined);
  }

  private async autoplay() {
    const game = this.store.load();
    if (!game || !game.autoplay || game.result) return;
    const v = view(game);
    if (v.toMove !== "raul") return;
    await new Promise((r) => setTimeout(r, this.replyDelayMs));
    const uci = await this.engine.bestMove(v.fen, game.elo);
    const latest = this.store.load();
    if (!uci || !latest || latest.id !== game.id || latest.moves.length !== game.moves.length) return;
    this.store.save(applyMove(latest, uci, "raul"));
  }
}

function sanLine(moves: string[], pv: string[]): string {
  const chess = replay(moves);
  const out: string[] = [];
  for (const uci of pv.slice(0, 6)) {
    try {
      out.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" }).san);
    } catch {
      break;
    }
  }
  return out.join(" ");
}
