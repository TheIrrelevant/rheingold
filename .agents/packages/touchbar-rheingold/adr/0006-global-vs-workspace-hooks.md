---
type: adr
description: One rheingold touchbar feature, two entries - the workspace HOOK_RULES line for sessions of this workspace, and a global hook.ts touchbar mode (pings pattern) for sessions elsewhere, with one writer per session.
status: approved
date: 2026-12-05
owner: example-architect
last-updated: 2026-12-05
last-model: claude-opus-5-5 (example-architect)
last-change: approved by the user 2026-12-05 ("approve architecture"); moved to GITHUB/TouchbarRheingold
---

# 0006. Global vs workspace hooks

## Context

rheingold hooks run only in sessions started inside this workspace (project configs: `.claude/settings.json`, `.cursor/hooks.json`, `.codex/hooks.json`, `.pi/extensions/rheingold.ts`). the user also runs agents in other folders. The precedent for a global path is Warhammer 40k Pings: `hook.ts pings <host>` registered by an installer in `~/.claude/settings.json`, `~/.codex/hooks.json`, `~/.cursor/hooks.json` and global Pi; MEMORY.md calls it "the only rheingold path that runs outside the workspace". Global and project hooks both fire inside the workspace, so two writers could race on one session file.

## Options

1. **Workspace rule only** - simplest, all rules in one engine; sessions outside the workspace never appear on the bar.
2. **Global mode only** - covers every session with one writer; bypasses the HookRule engine the user asked for and needs four global configs even for workspace sessions.
3. **One feature, two entries, one writer per session** - `features/touchbar` holds the writer and its HookRule. Inside the workspace it runs as `// plugin:touchbar` in `HOOK_RULES`. Outside, a global `hook.ts touchbar <host>` mode runs an engine with only that rule and **exits early when the session belongs to the workspace** (Claude: `CLAUDE_PROJECT_DIR` is the workspace root; Cursor: a `workspace_roots` entry inside it; Codex and Pi: payload `cwd` inside it), so each session has exactly one writer. Records carry `inWorkspace`. Like pings, the global Claude entry also drops Claude-format runs fired by Cursor (`cursor_version`) or Codex (`turn_id`), whose own entries write.

## Decision

the user 2026-12-05: approved for the workspace rule only (slice 1d). The global mode is not approved yet; it is discussed after 1d works and then needs its own go and the MEMORY rule change.

Recommend option 3, implemented in two steps: slice 1d ships the workspace rule (option 1 behaviour); the global mode follows as a separate approved step once the user agrees to extend the MEMORY rule (pings would no longer be the only global path). Install / uninstall of the global entries reuses the pings installer shape (a `touchbar` section, `--uninstall` removes only our entries; Codex needs one `/hooks` trust).

## Consequences

- One writer implementation, one contract, tested once.
- MEMORY.md Hooks section changes (global touchbar mode) and rheingold gets ADR 0015 (feature, engine handlers, `host` on `HookEvent`, global mode).
- Cost outside the workspace: one node start per hooked event (about 60-100 ms). The global event set can drop PreToolUse (tool name then stays empty) if the user prefers speed; PostToolUse is needed to leave "needs you" after an approval.
- The ownership test (project dir vs cwd) must be verified per host in 1d; a misjudged session gets two writers computing the same record from the same events; worst case is a timestamp off by one event, not a wrong phase.

## Over-engineering check

Earned by a real need (sessions outside the workspace); the global step is deferred until the user asks for it.
