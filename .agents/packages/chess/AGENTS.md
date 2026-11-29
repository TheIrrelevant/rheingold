---
type: package-guide
description: Purpose, profile, public API, dependencies, file map, and test command of @rheingold/chess.
profile: C
layer: business
kind: library
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
last-change: Profile C with the board app as a stated exception (rheingold close-out C3, the architect's review); earlier: create the package
---

# @rheingold/chess

## Purpose

Chess for Raul (persona `raul`, skill `chess-play`). the user plays on a board page in Google Chrome, also in a floating picture-in-picture window; Raul's moves come from Stockfish at a set Elo (autoplay) or from Raul through MCP tools. Raul reviews the game afterwards.

## Run

- Standalone server: `node --experimental-strip-types src/main.ts` (port `CHESS_PORT`, default 4747; data `CHESS_DATA`, default `data/`).
- The rheingold tool `chess_new` starts it detached when it is not running (`ChessClient.ensure`). It keeps running after the MCP session ends, so games survive sessions. Stop it by its PID only.
- Page: `http://localhost:4747`. The square button opens picture-in-picture (Chrome 116+, Document Picture-in-Picture API); the floating window loads `/?pip=1` in an iframe (compact layout).

## Public API

- `ChessClient` (used by rheingold `src/features/chess/external.ts`): `ensure`, `newGame`, `state`, `move`, `comment`, `evaluate`, `review`.
- `ChessService`: game flow and autoplay. `createChessServer`: HTTP routes. `Store`: `data/game.json` and `data/games/<id>.pgn`.
- `Engine`: Stockfish WASM, `analyse(fen, depth, multipv)`, `bestMove(fen, elo)`. Elo 1320-3190 uses `UCI_Elo`, below uses `Skill Level` 0-5.
- Game model (`game.ts`): `newGame`, `applyMove`, `resign`, `view`, `pgn`.

## HTTP API

GET `/api/health`, `/api/state`, `/api/eval?depth=`, `/api/review?depth=`. POST `/api/new {color, elo, autoplay}`, `/api/move {uci}` (the user), `/api/resign`, `/api/raul/move {uci, comment}`, `/api/raul/comment {text}`.

## Architecture

Profile C library (`.agents/architecture/RULE.md` 5): game model, review and service are business; disk, engine and process launch are adapters. Stated exception: the package ships its own local board app (entry `src/main.ts`, HTTP transport `src/server.ts`, static assets `web/`), outside the C layer set. No split while nothing else imports the game core and the app needs no own release; split when either happens. `check:arch` runs arch-check.

## Entry

- `src/server.ts`

## Adapters

- `src/engine.ts`
- `src/store.ts`
- `src/client.ts`

## Pure

- `chess.js`

## Dependencies

- `chess.js` 1.4.0 (BSD-2): rules, SAN, PGN.
- `chessground` 9.2.1 (GPL-3.0): board UI, served from `node_modules`.
- `stockfish` 19.0.1 (GPL-3.0): Stockfish WASM, flavor `lite-single`. Its loader overwrites `globalThis.fetch` in Node; `Engine` restores it.
- GPL is fine for this private local tool; do not distribute without checking the licences.

## File Map

- `src/game.ts` - pure game model
- `src/store.ts` - JSON and PGN files
- `src/engine.ts` - Stockfish wrapper
- `src/review.ts` - post-game review
- `src/service.ts` - game flow, autoplay
- `src/server.ts` - HTTP server
- `src/main.ts` - standalone entry
- `src/client.ts` - client for MCP tools
- `web/index.html`, `web/style.css`, `web/app.js` - board page (obsidian and bone squares, Kraftreich labels)

## Test

`npm test` and `npm run check:arch` (14 tests: model, engine, autoplay, review, HTTP API).
