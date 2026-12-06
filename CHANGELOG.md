---
type: changelog
description: Release notes for Rheingold, newest first.
last-updated: 2026-12-06
---

# Changelog

## Unreleased - 2026-12-06

- Touchbar Rheingold (`.agents/packages/touchbar-rheingold`): a macOS Touch Bar info bar that shows each AI agent host (Claude Code, Codex, Cursor, Pi) with its own mascot and state (ready, working, needs you, done); long-press a slot for model, context, plan usage and session. Swift, SwiftPM, no install: the hook engine starts the built bundle on the first prompt and it quits after 10 idle minutes. Code ported from nokzon/touchbar-claude stays MIT (see its `THIRD-PARTY-NOTICES.md`).
- `touchbar` hook rule (ADR 0015 with amendments 1 to 3): observe-only, last in `HOOK_RULES`; writes one state record per session to `~/.rheingold/touchbar/v1/sessions/` (contract v1, optional `model`, Cursor folder from `workspace_roots`) and starts the bundle (env `RHEINGOLD_TOUCHBAR_APP`, empty disables it). `HookEvent.host`, optional `onNotification` and `onSessionEnd` handlers in the engine.
- `blockedChars` is read: the file-language guard takes its characters from the config (`"turkish"` preset, any other text blocks its own characters, empty blocks nothing); closes the known gap of 0.2.0.

## 0.2.0 - 2026-11-29

The git history of this repository was restarted for this release; the entries below it describe the earlier work.

- New architecture for the rheingold MCP (Profile B of `.agents/architecture/RULE.md`): layers as folders (`kernel/`, `infra/`, `hosts/`, `features/<name>/`), one feature per slice with `tools.ts`, `rules.ts`, logic, io and external files, and no imports between features. Business code works over ports, so most tests run on in-memory fakes.
- Plugin lists: `TOOL_GROUPS` in `src/plugins.ts` and `HOOK_RULES` in `src/plugins/hooks.ts`, one line per tool group or rule; removing a line removes that plugin and nothing else.
- Hook engine: `hook.ts` -> `hosts/codex.ts` / `hosts/pi.ts` payload rewrites -> `hosts/engine.ts` `runHook` over 13 ordered rules, each in `src/features/<name>/rules.ts`. A throwing rule is skipped and reported while the others still run (per-rule fail-open). Session state keys have one owning feature each. The old `src/hooks/` folder is gone.
- `ARCHITECTURE.md`, `AGENTS.md` and ADRs 0001 to 0014 in `.agents/mcp/rheingold/`; the workspace architecture rule in `.agents/architecture/RULE.md`.
- `@rheingold/arch-check` (`.agents/packages/arch-check`): zero-dependency architecture check by import analysis for Profile B and C packages; `npm run check:arch` in the MCP, spawn, comfy and chess packages.
- `arch` hook rule (ADR 0013): `status: approved` only in a turn where the user wrote `approve architecture`, a new `package.json` needs a declaring `AGENTS.md`, a repository without commits needs an approved `ARCHITECTURE.md`, and arch-check findings of written `.ts` files come back as a note.
- Generation gate (ADR 0014): one `generate-gate` rule for every asset-generating tool (Krea, Blender, Adobe generative fill and expand, `comfy_generate`); it opens only when the user's own message says `go generate`, for that turn. The per-label `generate <job-label>` form is removed.
- Band approval (ADR 0014): part of the `content-band` rule; `approve P03` (also `approve P03 P04`, `approve post 3, 4`) opens `master -> approved` for exactly those posts in that turn.
- ComfyUI as a plugin: the `comfy` feature registers the `comfy_*` tools as one tool group and reaches `@rheingold/comfy` only through its `external.ts`.
- `@rheingold/chess` (`.agents/packages/chess`) and the `chess_*` tools are now included.
- Configuration: `infra/config.ts` reads the layout keys plus `userName`, `blockedChars`, `node`, `modes`, `band`, `personaNames`, `exampleBrand`, `advisorName` and `defaultGuideline`; a missing or broken config yields neutral defaults and the new `config-warning` rule. `rheingold.config.example.json` lists every key.
- Known gap: the file-language guard is fixed to Turkish characters in code; `RHEINGOLD_BLOCKED_CHARS` is no longer read and the `blockedChars` key is not used by any check yet.
- README, `AGENTS.md` and `MEMORY.md.example` describe the new layout; code links name files without line anchors.

## Unreleased - 2026-11-29

- Agent pings: `@rheingold/warhammer-40k-pings` (`.agents/packages/warhammer-40k-pings`) plays a voice line on agent events in Claude Code, Codex, Cursor and Pi, with any model and in any folder. `install.sh` registers global hooks (backups, own entries only, `--uninstall`), `fetch-pack.sh` downloads a pack from the OpenPeon registry at its pinned tag, checks every sha256 and keeps it in `~/.rheingold/pings` (default pack Warhammer 40k Dawn of War Chaplain, CC-BY-NC-4.0; no audio in this repository), `ping.sh` plays it (mute, volume, status, debounce).
- Hook entry `hook.ts pings <host>` with the rule `hooks/pings.ts` (event to category per host, Cursor JSON replies, silence for spawned children and for Claude-format runs inside Cursor or Codex) and `pings.test.ts`. `@rheingold/spawn` marks children with `RHEINGOLD_CHILD=1`.
- README hook rules table, repository layout and `MEMORY.md.example` list the pings; README section "Agent pings" (events, setup, voice pack source and licence: the audio is not distributed here, personal use from the author's repository).

## Unreleased - 2026-11-27

- ComfyUI connector: `@rheingold/comfy` (`.agents/packages/comfy`, no dependencies) with an HTTP client for ComfyUI (health, upload, queue, history and queue polling, outputs, download, cancel), workflow templates with `<name>.meta.json` sidecars (kind, owner personas, named inputs), an append-only jobs log (`comfy/jobs.jsonl`) and three example templates (image, video, 3D). Local server by default (`http://127.0.0.1:8188`), remote through `RHEINGOLD_COMFY_URL` and an optional `RHEINGOLD_COMFY_TOKEN`.
- MCP tools `comfy_status`, `comfy_templates`, `comfy_generate`, `comfy_job`, `comfy_cancel` (`comfy-tools.ts`); `comfy_generate` refuses personas that are not owners of the template (generic ids `art-director`, `video-director`, `architectural-designer`).
- Generate gate hook (`hooks/generate-gate.ts`): `comfy_generate` runs only in a turn where the user's own prompt says `generate <job-label>` or `go generate`; children never open it. Wired into UserPromptSubmit (adapters) and PreToolUse (`sessionVerdict`); listed in `session_begin` hooks and tools and in `MEMORY.md.example`.
- Tool skill `.agents/skills/comfy/use/SKILL.md` with local and remote setup. `comfy/` is gitignored.
- README: ComfyUI section with control stages diagram, generate gate in the hook rules table, comfy tools in the MCP tools table, architecture and layout updated; code anchors re-resolved.
- Tested against a mock ComfyUI server only.

## 0.1.0 - 2026-11-26

- First public export: rheingold MCP server (session gate, plan and calendar, handoff and experience, agency / creative / money catalogs, spawn tools), hook engine with host adapters for Claude Code, Cursor, Codex and Pi, `@rheingold/spawn` package.
- Elizabeth (agency lead) persona with her five skills as a worked example; two generic example personas and a skill template.
- Content band: enforced human-in-the-loop gate. `master -> approved` is allowed only in a turn where the user's own prompt says `approve <post-id>`, for exactly those posts; children and agent output cannot open it (`hooks/band-approval.ts`, `band-approval.test.ts`). Rules documented in `docs/content-band.md`.
- File-language guard is configurable: `RHEINGOLD_BLOCKED_CHARS` (preset `turkish`), off when unset.
- Mode prompts reply in the user's language (from `USER-PREFERENCES.md`); code strings say "the user" instead of a personal name.
- Configurable layout: `src/layout.ts` reads `rheingold.config.json` (gitignored) over neutral defaults (`knowledge/`, `knowledge/profile`, `knowledge/ideas`, `knowledge/research`, `agency/<platform>/<brand>/{guideline,strategy,content,reports,archive}`); every folder and name template the rules use comes from it. `rheingold.config.example.json` lists the defaults. the naming and index hooks are now `knowledge-rules.ts` and `knowledge-index.ts`; `layout.test.ts` runs the rules on the defaults and on a nested custom layout.
- README: single source of truth, configurable layout, same MCP tools on every host and tool ownership through tool skills (`example-tool` skill), why Pi, Elizabeth flow / stage / ownership diagrams; all mermaid blocks validated with mermaid-cli. `.claude/CLAUDE.md` router added.
- Spawn log time zone from `RHEINGOLD_TZ` (default: system zone); complete tool list in `session_begin`; tool schema examples use example personas.
- References to unexported files replaced (`docs/content-band.md`, README sections); dangling `@depends` fixed or dropped.
- Templates: `AGENTS.md`, `MEMORY.md.example`, `USER-PREFERENCES.md.example`, `.mcp.json.example`, `.cursor/mcp.json.example`, `.codex/config.toml.example`, `.pi/mcp.json.example`; `.claude/commands` and `.cursor/commands` are symlinks to `.agents/commands`.
- Kraftreich proprietary licence with an explicit review-only clause: reading the source on GitHub is permitted, any use requires written permission.
- Tests are hermetic: `test-workspace.ts` builds a temp workspace fixture; `listProjectMcpServers` falls back from `.cursor/mcp.json` to `.mcp.json` and to an empty list; fixtures use example ideas, claims, brands and personas only. 144/144 (MCP) and 14/14 (spawn) pass on a fresh clone.
