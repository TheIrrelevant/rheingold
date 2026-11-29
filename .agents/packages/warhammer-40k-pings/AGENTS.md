---
type: package-guide
description: Purpose, profile, public API, dependencies, file map, setup and test command of @rheingold/warhammer-40k-pings.
profile: B
layer: infra
kind: integration
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
last-change: Profile B integration kit with the stated exception (rheingold close-out C4, the architect's review); earlier: create
---

# @rheingold/warhammer-40k-pings

## Purpose

Sound-only pings for agent events in every host on the machine (Claude Code, Codex, Cursor, Pi), with any model and in any folder: a voice line when a session starts, a prompt is taken, a task is done, a permission is needed, the context is compacted, and a session ends. No UI, no notifications, no tab titles. The default voice pack is the Warhammer 40,000: Dawn of War Chaplain from the OpenPeon registry.

## Architecture

Profile B integration kit (`.agents/architecture/RULE.md` 5): shell scripts plus a Pi host template; the logic lives in the rheingold MCP (`src/features/pings`, `infra/pinger.ts`). Stated exception: shell plus a host template, not import-checked (there is no `src/`), review only; the path coupling with rheingold (`install.sh` and `pi-extension.ts` call rheingold `hook.ts pings`, rheingold runs `ping.sh`) is intended, owned by rheingold, and is a runtime path, not an import.

## How it works

`host hook -> hook.ts pings <host> -> src/features/pings (MCP) -> ping.sh <category> -> afplay`

- `install.sh` writes one global hook per event into each host it finds: `~/.claude/settings.json`, `~/.codex/hooks.json`, `~/.cursor/hooks.json`, and the Pi extension `~/.pi/agent/extensions/warhammer-40k-pings.ts` (rendered from `pi-extension.ts`). It keeps a `<config>.w40k-backup`, touches only its own entries, and fetches the default pack when none is active.
- `hook.ts pings <host>` runs only this rule (no workspace rule leaves the workspace): it maps the event to a category, answers in the host's format (Cursor: JSON, others: silent), and starts `ping.sh` detached.
- Silent cases: spawned children (`RHEINGOLD_CHILD=1`, set by `@rheingold/spawn`), and Claude-format hook runs inside Cursor or Codex (their own binding plays).
- `ping.sh` picks a random line of the category (never the same line twice in a row), one line per category within 3 seconds.

| Category | Claude / Codex | Cursor | Pi |
|---|---|---|---|
| session.start | SessionStart | sessionStart | session_start |
| task.acknowledge | UserPromptSubmit | beforeSubmitPrompt | before_agent_start |
| task.complete | Stop | stop | agent_settled |
| input.required | Notification (permission_prompt) / PermissionRequest | - | - |
| resource.limit | PreCompact | preCompact | - |
| session.end | SessionEnd | sessionEnd | session_shutdown |

## Voice pack (never in the repo)

`fetch-pack.sh [pack]` downloads a pack named in the OpenPeon registry (`RHEINGOLD_PINGS_REGISTRY`, default `https://peonping.github.io/registry/index.json`) from its source repository at the pinned tag, copies only the sounds its `openpeon.json` lists after checking each sha256, and writes `sounds.tsv` (category, file). Everything lands in the pings home `RHEINGOLD_PINGS_HOME` (default `~/.rheingold/pings`), outside the repository. Default pack `wh40k-dow-chaplain` (Hamidhasan/openpeon-wh40k-chaplain, CC-BY-NC-4.0): game audio for private use; do not redistribute it.

## Controls

- `ping.sh --toggle` (mute everywhere), `ping.sh --volume 0.3` (default 0.5), `ping.sh --status`.
- `fetch-pack.sh <name>` switches to another registry pack.
- `install.sh --uninstall` removes only these hooks and the Pi extension.

## Setup

1. `RHEINGOLD_NODE=<stable node path> sh install.sh` (node 22.13+; without it the node on PATH is written into the hooks).
2. Codex: trust the new hooks once in `/hooks`. Hook timeout is 3 s (Codex clamps SessionEnd to 3 s).
3. Hooks are read at session start: open a new session in each host.

## Dependencies

macOS `afplay`, `python3`, `curl`, `tar`; the rheingold MCP hook entry `../../mcp/rheingold/src/hook.ts`. No npm dependencies.

## File map

- `install.sh`: host registration and removal.
- `fetch-pack.sh`: pack download and verification.
- `ping.sh`: player and controls.
- `pi-extension.ts`: Pi extension template (`__NODE__`, `__HOOK__` filled by install.sh).
- MCP side: `../../mcp/rheingold/src/features/pings/` (logic), `hook.ts` (`pings` mode), `pings.test.ts`.

## Test

`node --experimental-strip-types --test ../../mcp/rheingold/src/pings.test.ts`
