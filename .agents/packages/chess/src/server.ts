/*
 * ---metadata---
 * type: app-source
 * @description: HTTP server for the board page: static web files, chessground from node_modules, JSON API for the user (page) and Raul (MCP tools).
 * @depends: src/service.ts
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { type IncomingMessage, type Server, type ServerResponse, createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import type { ChessService } from "./service.ts";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

export type ServerPaths = { web: string; chessground: string };

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function sendFile(res: ServerResponse, base: string, rel: string) {
  const file = resolve(base, normalize(rel).replace(/^([/\\])+/, ""));
  if (!file.startsWith(resolve(base)) || !existsSync(file) || !statSync(file).isFile()) return send(res, 404, { error: "not found" });
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
  res.end(readFileSync(file));
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export function createChessServer(service: ChessService, paths: ServerPaths): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const p = url.pathname;
    try {
      if (req.method === "GET") {
        if (p === "/" || p === "/index.html") return sendFile(res, paths.web, "index.html");
        if (p.startsWith("/web/")) return sendFile(res, paths.web, p.slice(5));
        if (p.startsWith("/vendor/cg/")) return sendFile(res, join(paths.chessground, "dist"), p.slice(11));
        if (p.startsWith("/vendor/cg-assets/")) return sendFile(res, join(paths.chessground, "assets"), p.slice(18));
        if (p === "/api/health") return send(res, 200, { ok: true, app: "raul-chess" });
        if (p === "/api/state") return send(res, 200, service.state());
        if (p === "/api/eval") return send(res, 200, await service.evaluate(Number(url.searchParams.get("depth") ?? 12)));
        if (p === "/api/review") return send(res, 200, await service.review(Number(url.searchParams.get("depth") ?? 10)));
      }
      if (req.method === "POST") {
        const b = await body(req);
        if (p === "/api/new") return send(res, 200, service.start(b as never));
        if (p === "/api/move") return send(res, 200, service.move(String(b.uci), "master"));
        if (p === "/api/resign") return send(res, 200, service.resign("master"));
        if (p === "/api/raul/move") {
          const v = service.move(String(b.uci), "raul", b.comment === undefined ? undefined : String(b.comment));
          return send(res, 200, v);
        }
        if (p === "/api/raul/comment") return send(res, 200, service.comment(String(b.text ?? "")));
      }
      send(res, 404, { error: "not found" });
    } catch (err) {
      send(res, 400, { error: (err as Error).message });
    }
  });
}
