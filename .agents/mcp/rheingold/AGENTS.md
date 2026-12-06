---
type: package-guide
description: Purpose, profile, public API, dependencies, file map, legacy list and test commands of the rheingold MCP (session gate, hooks, plan, handoff, experience, spawning).
profile: B
layer: entry
kind: platform
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
last-change: touchbar bundle default moved to the package (ADR 0015 amendment 3); earlier: touchbar state folder and bundle env (ADR 0015); earlier: design now in ARCHITECTURE.md (pilot S11d); earlier: legacy list empty, shims moved to src/testkit, file map (pilot S11b); earlier: rule engine and HOOK_RULES in the file map, pre-checks and pennybacker-mode off the legacy list (pilot S9e); earlier: hosts and features in the file map, hooks/codex.ts off the legacy list (pilot S8); earlier: kernel and infra in the file map (pilot S2); earlier: profile B declared, legacy list for arch-check
---

# rheingold MCP

## Purpose

Workspace runtime for every host (Claude Code, Cursor, Codex, Pi): the MCP server (`src/server.ts`) with the session, plan, handoff, experience, agency, ideas, spawn, chess and Example App tools, and the single hook entry (`src/hook.ts`) for host hooks, git stages and the global pings. Design: `ARCHITECTURE.md` and `adr/` in this package (code-true since S11; the approved workspace draft `docs/rheingold/ARCHITECTURE-draft.md` keeps the step plan and history).

## Public API (frozen)

- MCP tool names and input schemas (F6), snapshot in `src/server.test.ts`.
- Entry paths `src/server.ts`, `src/hook.ts` (F1, F2); `hook.ts` argv modes `claude|cursor|codex|pi|pi-skills|pings <host>|git pre-commit|pre-push|install`.

## Dependencies

`@modelcontextprotocol/sdk`, `zod`, `@rheingold/spawn` (`.agents/packages/spawn`), `@rheingold/chess` (`.agents/packages/chess`), `@rheingold/comfy` (`.agents/packages/comfy`; env `RHEINGOLD_COMFY_URL`, `RHEINGOLD_COMFY_TOKEN`), `@rheingold/arch-check` (`.agents/packages/arch-check`: runtime for the arch hook notes in `features/arch/external.ts`, and the `check:arch` script by path). Writes the Touchbar Rheingold state folder `~/.rheingold/touchbar` (env `RHEINGOLD_TOUCHBAR_DIR`) and starts its bundle (env `RHEINGOLD_TOUCHBAR_APP`, default `.agents/packages/touchbar-rheingold/build/Touchbar Rheingold.app`, empty = never) (ADR 0015 amendment 3).

## Repository

Nested git repo with a private remote (`TheIrrelevant/rheingold-private`), one tag per pilot step; every commit stages `CHANGELOG.md`. The public `GITHUB/Rheingold` is fed only by the one-way sanitizing sync (S12).

## Legacy

Empty since S11b: every source file sits in the Profile B layout. The old shims live on as test kits in `src/testkit/` (test files without tests).

## File Map

Profile B layout: `src/server.ts`, `src/hook.ts`, `src/plugins.ts` (entry: TOOL_GROUPS, HOOK_RULES, hookEngine); `src/kernel/` (types, ports, HookRule, session owners, pure shared helpers; surface `kernel/index.ts`); `src/infra/` (one adapter per system port, in-memory fakes; surface `infra/index.ts`); `src/hosts/` (host boundary: `reply.ts`, `codex.ts` and `pi.ts` over `HostDeps`, `engine.ts` runs the hook rules in order, `snapshot.ts`; surface `hosts/index.ts`); `src/features/<feature>/` (logic, io, store, external, tools, rules, each with `index.ts`); `native/calendar.swift` (EventKit bridge). Tests sit next to the code; `src/*.test.ts` are the older integration tests, which call the legacy signatures through the test kits in `src/testkit/` (config fixture `testkit/config.test.ts`).

## Test

- `npm test` - unit tests and the composition smoke (`src/server.test.ts`, `src/hook.test.ts`); the test kits in `src/testkit/` are not run on their own.
- `npm run check:arch` - arch-check report (Profile B; legacy files warn).
- Both run only at checkpoints with the user's go.
