---
type: agent-instructions
description: Minimal workspace entrypoint for all AI agents; defers authority to MEMORY.md.
last-updated: 2026-11-29
last-change: config holds names and roles too; architecture rule pointer; earlier: generic entrypoint for the public example
---

# Agent Entrypoint

`MEMORY.md` is the workspace authority for rules, startup and workflow. Copy `MEMORY.md.example` to `MEMORY.md` and `USER-PREFERENCES.md.example` to `USER-PREFERENCES.md`, then adapt both. Folder names (knowledge base, profile, ideas, agency), the user's name, mode personas and content band roles come from `rheingold.config.json`; copy `rheingold.config.example.json` to start. Code changes follow `.agents/architecture/RULE.md`; the rheingold MCP's design is in `.agents/mcp/rheingold/ARCHITECTURE.md`.

## Startup

1. Call `session_begin` on the rheingold MCP server. It returns the workspace rules, the user preferences and the persona table.
2. Show the persona table and let the user pick one.
3. Call `persona_select` with the chosen id. Until then the session gate allows only rheingold tools.
4. Report the persona's skills and the due plan items briefly, then wait for the user's request.

## Fallback

If the rheingold MCP server is not available, read `MEMORY.md` and `USER-PREFERENCES.md` directly and ask the user for a persona. Never invent a persona that has no file under `.agents/personas/`.
