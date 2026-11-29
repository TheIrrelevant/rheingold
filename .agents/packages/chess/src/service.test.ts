/*
 * ---metadata---
 * type: test
 * @description: Tests for engine, store, service autoplay, review and the HTTP API (real Stockfish WASM, temp data dir).
 * @depends: src/engine.ts, src/store.ts, src/service.ts, src/server.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Engine, parseInfo, strengthOptions } from "./engine.ts";
import { createChessServer } from "./server.ts";
import { ChessService } from "./service.ts";
import { Store } from "./store.ts";

const engine = new Engine();
after(() => engine.close());
const fresh = () => new ChessService(new Store(mkdtempSync(join(tmpdir(), "chess-"))), engine, 0);

test("strength: UCI_Elo from 1320, skill level below", () => {
  assert.ok(strengthOptions(1500).includes("setoption name UCI_Elo value 1500"));
  assert.ok(strengthOptions(800).some((c) => c.startsWith("setoption name Skill Level value ")));
  assert.equal(parseInfo("info depth 10 multipv 2 score mate -3 nodes 1 pv e2e4 e7e5")?.mate, -3);
});

test("engine finds mate in one", async () => {
  const lines = await engine.analyse("r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", 8, 1);
  assert.equal(lines[0].uci, "h5f7");
  assert.equal(lines[0].mate, 1);
});

test("autoplay answers master's move with a legal reply", async () => {
  const s = fresh();
  s.start({ color: "white", elo: 1400 });
  s.move("e2e4", "master");
  await s.settled();
  const v = s.state()!;
  assert.equal(v.san.length, 2);
  assert.equal(v.toMove, "master");
});

test("raul opens when master plays black", async () => {
  const s = fresh();
  s.start({ color: "black", elo: 1200 });
  await s.settled();
  assert.equal(s.state()!.san.length, 1);
});

test("without autoplay raul moves through the tool, with a comment", async () => {
  const s = fresh();
  s.start({ color: "black", autoplay: false });
  await s.settled();
  assert.equal(s.state()!.san.length, 0);
  const v = s.move("d2d4", "raul", "Queen's pawn.");
  assert.equal(v.comment, "Queen's pawn.");
  assert.equal(s.move("d7d5", "master").comment, "");
});

test("review flags the blunder and archives the PGN", async () => {
  const dir = mkdtempSync(join(tmpdir(), "chess-"));
  const s = new ChessService(new Store(dir), engine, 0);
  s.start({ color: "black", autoplay: false });
  for (const [uci, by] of [["e2e4", "raul"], ["e7e5", "master"], ["f1c4", "raul"], ["b8c6", "master"], ["d1h5", "raul"], ["g8f6", "master"], ["h5f7", "raul"]] as const) s.move(uci, by);
  const r = await s.review(8);
  assert.equal(r.result, "1-0");
  assert.equal(r.moments.at(-1)?.played, "Nf6");
  assert.ok(r.moments.at(-1)!.loss >= 300);
  assert.equal(readdirSync(join(dir, "games")).length, 1);
});

test("HTTP API: page, chessground, state, move, errors", async () => {
  const pkg = join(dirname(fileURLToPath(import.meta.url)), "..");
  const s = fresh();
  const server = createChessServer(s, { web: join(pkg, "web"), chessground: join(pkg, "node_modules", "chessground") });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    assert.match(await (await fetch(base + "/")).text(), /Raul \/ Chess/);
    assert.equal((await fetch(base + "/vendor/cg/chessground.js")).status, 200);
    assert.equal((await fetch(base + "/web/../src/main.ts")).status, 404);
    assert.equal(await (await fetch(base + "/api/state")).json(), null);
    const post = (p: string, b: unknown) => fetch(base + p, { method: "POST", body: JSON.stringify(b) });
    await post("/api/new", { color: "white", elo: 1300, autoplay: false });
    const bad = await post("/api/move", { uci: "e2e5" });
    assert.equal(bad.status, 400);
    assert.match((await bad.json()).error, /illegal/);
    assert.equal((await (await post("/api/move", { uci: "e2e4" })).json()).toMove, "raul");
    assert.equal((await (await post("/api/raul/move", { uci: "c7c5", comment: "Sicilian." })).json()).comment, "Sicilian.");
  } finally {
    server.close();
  }
});
