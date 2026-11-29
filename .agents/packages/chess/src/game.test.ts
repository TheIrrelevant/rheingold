/*
 * ---metadata---
 * type: test
 * @description: Tests for the pure game model: turns, legality, promotion, mate result, resign, view and PGN.
 * @depends: src/game.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMove, newGame, pgn, resign, view } from "./game.ts";

test("white master moves first, then it is raul's turn", () => {
  let g = newGame("white", 1200);
  assert.equal(view(g).toMove, "master");
  g = applyMove(g, "e2e4", "master");
  const v = view(g);
  assert.equal(v.toMove, "raul");
  assert.deepEqual(v.lastMove, ["e2", "e4"]);
  assert.deepEqual(v.san, ["e4"]);
});

test("black master waits for raul", () => {
  const g = newGame("black", 1500);
  assert.equal(view(g).toMove, "raul");
  assert.throws(() => applyMove(g, "e7e5", "master"), /not master's turn/);
});

test("illegal and malformed moves are rejected", () => {
  const g = newGame("white", 1200);
  assert.throws(() => applyMove(g, "e2e5", "master"), /illegal move/);
  assert.throws(() => applyMove(g, "castle", "master"), /not a UCI move/);
});

test("dests list legal targets for the side to move", () => {
  const v = view(newGame("white", 1200));
  assert.deepEqual(v.dests.g1.sort(), ["f3", "h3"]);
  assert.equal(Object.keys(v.dests).length, 10);
});

test("scholar's mate ends the game 1-0 and blocks further moves", () => {
  let g = newGame("white", 1200);
  const line: [string, "master" | "raul"][] = [
    ["e2e4", "master"], ["e7e5", "raul"], ["f1c4", "master"], ["b8c6", "raul"],
    ["d1h5", "master"], ["g8f6", "raul"], ["h5f7", "master"],
  ];
  for (const [uci, by] of line) g = applyMove(g, uci, by);
  const v = view(g);
  assert.equal(v.result, "1-0");
  assert.equal(v.toMove, null);
  assert.deepEqual(v.dests, {});
  assert.throws(() => applyMove(g, "e8e7", "raul"), /game is over/);
  assert.match(pgn(g), /\[White "the user"\][\s\S]*Qxf7# 1-0/);
});

test("pawn promotion defaults to a queen", () => {
  let g = newGame("white", 1200);
  const line = ["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "c8b7", "a6b7", "h7h6"];
  line.forEach((uci, i) => (g = applyMove(g, uci, i % 2 === 0 ? "master" : "raul")));
  g = applyMove(g, "b7a8", "master");
  assert.equal(g.moves.at(-1), "b7a8q");
  assert.equal(view(g).san.at(-1), "bxa8=Q");
});

test("resign gives the win to the other side", () => {
  assert.equal(resign(newGame("white", 1200), "master").result, "0-1");
  assert.equal(resign(newGame("black", 1200), "master").result, "1-0");
  assert.equal(resign(newGame("white", 1200), "raul").result, "1-0");
});
