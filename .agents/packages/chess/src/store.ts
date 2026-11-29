/*
 * ---metadata---
 * type: app-source
 * @description: File store for the current game (data/game.json) and the archive of finished games (data/games/<id>.pgn).
 * @depends: src/game.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Game, pgn } from "./game.ts";

export class Store {
  private dir: string;

  constructor(dir: string) {
    this.dir = dir;
    mkdirSync(join(dir, "games"), { recursive: true });
  }

  private get file() {
    return join(this.dir, "game.json");
  }

  load(): Game | null {
    if (!existsSync(this.file)) return null;
    return JSON.parse(readFileSync(this.file, "utf8")) as Game;
  }

  save(game: Game): Game {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(game, null, 2));
    renameSync(tmp, this.file);
    if (game.result) writeFileSync(join(this.dir, "games", `${game.id}.pgn`), pgn(game));
    return game;
  }

  archive(): string[] {
    return readdirSync(join(this.dir, "games")).filter((f) => f.endsWith(".pgn")).sort();
  }
}
