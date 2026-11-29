/*
 * ---metadata---
 * type: app-source
 * @description: Stockfish 17 WASM (npm stockfish 19) wrapper: serialized UCI jobs, multi-line analysis, strength-limited best move.
 * @depends: stockfish
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export type Line = { uci: string; cp: number | null; mate: number | null; pv: string[] };

type Raw = { processCommand(cmd: string): void; listener?: (line: string) => void; terminate?: () => void };

/** Engine strength settings for an Elo target. Below 1320 Stockfish has no UCI_Elo, so Skill Level is used. */
export function strengthOptions(elo: number): string[] {
  if (elo >= 1320) {
    const e = Math.min(3190, Math.round(elo));
    return ["setoption name Skill Level value 20", "setoption name UCI_LimitStrength value true", `setoption name UCI_Elo value ${e}`];
  }
  const skill = Math.max(0, Math.min(5, Math.round((elo - 700) / 120)));
  return ["setoption name UCI_LimitStrength value false", `setoption name Skill Level value ${skill}`];
}

export function parseInfo(line: string): (Line & { multipv: number; depth: number }) | null {
  if (!line.startsWith("info ") || !line.includes(" pv ")) return null;
  const num = (key: string) => {
    const m = line.match(new RegExp(` ${key} (-?\\d+)`));
    return m ? Number(m[1]) : null;
  };
  const pv = line.split(" pv ")[1].trim().split(/\s+/);
  return { multipv: num("multipv") ?? 1, depth: num("depth") ?? 0, uci: pv[0], cp: num("score cp"), mate: num("score mate"), pv };
}

export class Engine {
  private raw: Raw;
  private queue: Promise<unknown> = Promise.resolve();
  private onLine: (line: string) => void = () => {};

  constructor(flavor = "lite-single") {
    const init = require("stockfish") as (flavor: string, cb: (line: string) => void) => Raw;
    // The emscripten loader overwrites globalThis.fetch in Node; keep the real one.
    const realFetch = globalThis.fetch;
    this.raw = init(flavor, (line) => this.onLine(line));
    globalThis.fetch = realFetch;
  }

  private job<T>(commands: string[], done: (line: string) => T | undefined, timeoutMs = 20000): Promise<T> {
    const run = () =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("engine timeout")), timeoutMs);
        this.onLine = (line) => {
          const out = done(line);
          if (out !== undefined) {
            clearTimeout(timer);
            this.onLine = () => {};
            resolve(out);
          }
        };
        for (const c of commands) this.raw.processCommand(c);
      });
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Top lines for a position, scores from the side to move. */
  analyse(fen: string, depth = 12, multipv = 3): Promise<Line[]> {
    const lines = new Map<number, Line>();
    return this.job(
      ["ucinewgame", "setoption name UCI_LimitStrength value false", "setoption name Skill Level value 20",
        `setoption name MultiPV value ${multipv}`, `position fen ${fen}`, `go depth ${depth}`],
      (line) => {
        const info = parseInfo(line);
        if (info) lines.set(info.multipv, { uci: info.uci, cp: info.cp, mate: info.mate, pv: info.pv });
        if (line.startsWith("bestmove")) return [...lines.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
        return undefined;
      },
    );
  }

  /** A move at the given strength. Returns null when the side to move has no move. */
  bestMove(fen: string, elo: number, movetimeMs = 400): Promise<string | null> {
    return this.job(
      ["setoption name MultiPV value 1", ...strengthOptions(elo), `position fen ${fen}`, `go movetime ${movetimeMs}`],
      (line) => {
        if (!line.startsWith("bestmove")) return undefined;
        const mv = line.split(/\s+/)[1];
        return mv && mv !== "(none)" ? mv : null;
      },
    );
  }

  close(): void {
    this.raw.terminate?.();
  }
}
