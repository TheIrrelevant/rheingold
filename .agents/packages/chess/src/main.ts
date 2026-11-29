/*
 * ---metadata---
 * type: app-source
 * @description: Standalone entry: starts the board server on CHESS_PORT (default 4747) with the store in data/.
 * @depends: src/server.ts, src/service.ts, src/store.ts, src/engine.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Engine } from "./engine.ts";
import { createChessServer } from "./server.ts";
import { ChessService } from "./service.ts";
import { Store } from "./store.ts";

export const DEFAULT_PORT = 4747;

const pkg = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.CHESS_PORT ?? DEFAULT_PORT);
const service = new ChessService(new Store(process.env.CHESS_DATA ?? join(pkg, "data")), new Engine());
const server = createChessServer(service, { web: join(pkg, "web"), chessground: join(pkg, "node_modules", "chessground") });

server.listen(port, "127.0.0.1", () => {
  console.log(`raul-chess on http://localhost:${port}`);
});
