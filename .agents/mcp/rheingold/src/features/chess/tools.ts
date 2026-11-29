/*
 * ---metadata---
 * type: app-source
 * @description: MCP tools chess_new, chess_state, chess_move, chess_comment, chess_eval, chess_review (names and schemas frozen, F6); errors come back as isError results; the user's name in the texts comes from Config.
 * @layer: backend
 * @depends: @modelcontextprotocol/sdk, zod, kernel/tool-result.ts, features/chess/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b): moved from chess-tools.ts
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult } from "../../kernel/index.ts";
import type { ChessPort } from "./logic.ts";

const reply = (body: unknown, isError = false) => ({ ...jsonResult(body), isError });

async function guarded(run: () => Promise<unknown>) {
  try {
    return reply(await run());
  } catch (err) {
    return reply({ error: (err as Error).message }, true);
  }
}

export function registerChessTools(server: McpServer, deps: { client: ChessPort; userName: string }): void {
  const { client, userName: user } = deps;
  server.registerTool(
    "chess_new",
    {
      description: `Start a chess game with ${user} on the board page (starts the board server if needed). With autoplay the server plays Raul's moves at the set Elo; without it Raul moves with chess_move.`,
      inputSchema: {
        color: z.enum(["white", "black"]).optional().describe(`${user}'s colour, default white.`),
        elo: z.number().int().min(600).max(3190).optional().describe("Raul's strength, default 3000."),
        autoplay: z.boolean().optional().describe("Server plays Raul's moves (default true)."),
      },
    },
    (args) => guarded(async () => ({ url: client.url, game: await client.newGame(args) })),
  );

  server.registerTool(
    "chess_state",
    { description: `Current game: FEN, SAN move list, side to move (${user.toLowerCase()} or raul), last move, check, result, Elo, comment.`, inputSchema: {} },
    () => guarded(async () => ({ url: client.url, game: await client.state() })),
  );

  server.registerTool(
    "chess_move",
    {
      description: "Play Raul's move in UCI (e2e4, e7e8q). Rejected when it is not Raul's turn or the move is illegal. Optional one-line comment shown under the board.",
      inputSchema: { uci: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/), comment: z.string().max(140).optional() },
    },
    ({ uci, comment }) => guarded(() => client.move(uci, comment)),
  );

  server.registerTool(
    "chess_comment",
    { description: "Show Raul's one-line comment under the board.", inputSchema: { text: z.string().max(140) } },
    ({ text }) => guarded(() => client.comment(text)),
  );

  server.registerTool(
    "chess_eval",
    {
      description: `Engine evaluation of the current position: top 3 lines with centipawn or mate score for the side to move and SAN lines. Do not reveal during play unless ${user} asks for a hint.`,
      inputSchema: { depth: z.number().int().min(6).max(20).optional() },
    },
    ({ depth }) => guarded(() => client.evaluate(depth)),
  );

  server.registerTool(
    "chess_review",
    {
      description: `Review the current or finished game: PGN, ${user}'s average centipawn loss and up to three critical moments with the better move.`,
      inputSchema: { depth: z.number().int().min(6).max(16).optional() },
    },
    ({ depth }) => guarded(() => client.review(depth)),
  );
}
