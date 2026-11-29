---
type: package-guide
description: Purpose, profile, public API, dependencies, file map, and test command of @rheingold/spawn.
profile: C
layer: business
kind: library
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
last-change: Profile C (rheingold close-out C2, the architect's review): spawner.ts, Adapters list, provider contract test; earlier: Cursor provider removed; Pi (OpenRouter) is the only provider
---

# @rheingold/spawn

## Purpose

Spawns subagents on other model families for the rheingold MCP, with the workspace subagent protocol applied. A child runs locally in the workspace, loads `MEMORY.md`, its persona, the hooks, and the rheingold MCP itself, does one task, and reports back. Children can be resumed with their context.

## Public API

- `createSpawner(provider, workspace, personaExists)` returns `spawn`, `resume`, `models` (each with `included`), `status`.
- `Provider` contract (`src/provider.ts`): id, model `rules`, startup style, models, status, spawn, resume. Add a model family by writing one provider; nothing else changes.
- `@rheingold/spawn/pi` exports `piProvider` and `PI_RULES` (Pi CLI, OpenRouter models; `:free` models only unless `allowPaid`).
- `personaMarker`, `parsePersonaMarker`: the `[rheingold persona=<id>]` marker the session gate reads.

## Protocol

1. Local runtime, `cwd` = workspace.
2. The prompt carries the persona marker. Pi children (`startup: "marker"`) skip `session_begin` / `persona_select`: the marker locks the persona, the prompt names the real provider and model.
3. The child does not spawn, commit, push, write handoffs, or run session end. The parent does.
4. Models: the provider's `rules` (default model, included models). Pi: OpenRouter `:free` only, default `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free`, exact `provider/id` (no aliases). Others need `allowPaid`; the rheingold MCP never passes it.
5. Nested spawn is refused through `RHEINGOLD_SPAWNER_PID`.
6. Pi children load only their persona's skills (`--no-skills --skill .agents/skills/<persona>`) and get MEMORY.md and USER-PREFERENCES.md appended to the system prompt. Pi runs `pi -a --mode json -p --session-id`, tools = built-ins + `mcp__rheingold__*` minus spawn, handoff_write and session_end (plan mode: read-only). A tool that starts before the rheingold hook message kills the run (unhooked).
7. Credentials: the OpenRouter key comes from the env or, for hosts started without it, from the user's interactive zsh; it is passed in the child env only. No browser login.

## Architecture

Profile C library (`.agents/architecture/RULE.md` 5): protocol and model policy behind the `Provider` port, one adapter per provider. `src/index.ts` only re-exports; `check:arch` runs arch-check. Stated exception: `policy.ts` reads `process.env` / `process.pid` through default parameters (the nested-spawn guard); callers can inject them, so it stays as reviewed.

## Adapters

- `src/providers/pi.ts`
- `src/providers/pi-stream.ts`

## Dependencies

- `pi` CLI (`@earendil-works/pi-coding-agent` 1.6.0, global npm install).

## File Map

- `src/provider.ts` - provider contract
- `src/policy.ts` - model resolution by provider rules, nested-spawn guard
- `src/prompt.ts` - child and resume prompts, persona marker
- `src/spawner.ts` - createSpawner (protocol on any provider)
- `src/index.ts` - public exports (re-exports only)
- `src/providers/pi.ts` - Pi CLI provider (args, model list, run with timeout and hook guard)
- `src/providers/pi-stream.ts` - Pi JSON event stream reader
- `src/spawn.test.ts` - tests with a fake provider
- `src/provider.test.ts` - Provider contract on the fake and the Pi provider (static parts)
- `src/pi.test.ts` - Pi stream, rules, args and marker prompt tests

## Test

`npm test` and `npm run check:arch` in this folder.
