---
type: adr
description: Plan item 15 / slice 1d - a touchbar hook feature that writes the Touchbar Rheingold state contract v1 for Claude, Codex, Cursor and Pi and starts the info bar; additive engine changes (host on every event, onNotification, onSessionEnd) and the missing host events.
status: approved
date: 2026-12-05
approved-by: the user (2026-12-05, "approve architecture")
owner: example-engineer
---

# 0015. Touchbar state writer

## Context

Touchbar Rheingold (`GITHUB/TouchbarRheingold` until 1f.2, now `.agents/packages/touchbar-rheingold`, private repo) shows agent state per host on the Touch Bar. Its approved architecture fixes the state contract v1 (its ADR 0002, ARCHITECTURE.md section 9): one JSON file per session in `~/.rheingold/touchbar/v1/sessions/<host>.<session>.json`, facts only (`phase`, `phaseSince`, `turnStartedAt`, `updatedAt`, ...), written by rheingold alone. Its ADR 0006 keeps the writer workspace-only for now; its ADR 0007 makes rheingold start the app (no install). Until now the app reads the upstream claudebar files (Claude only).

The engine cannot write that contract today:

- `HookEvent` carries no host. Codex and Pi payloads are rewritten to the Claude shape (`hosts/codex.ts`, `hosts/pi.ts`), so the host cannot be read from the payload; only `hook.ts` knows its mode.
- There are no handlers for Notification (Claude `permission_prompt`, Codex PermissionRequest) or SessionEnd, and the host configs do not send those events.

## Decision

1. **Engine, additive.** `HookEvent.host?: "claude" | "codex" | "cursor" | "pi"`, set by `hook.ts` from its mode and passed through `runHook`. New optional handlers `onNotification(ev: NotificationEvent)` (every rule runs, no output) and `onSessionEnd(ev: HookEvent)` (every rule runs, no output); `runHook` routes `notification`, `permissionrequest` (Codex) and `sessionend` to them. Rules that do not implement them are unaffected.
2. **Feature `features/touchbar/`** (logic pure over ports, `index.ts` public API), one rule `touchbarRule`, observe-only: it returns no text and no verdict, it never throws into the engine (the engine's per-rule guard stays the net), and it sits last in `HOOK_RULES` (`// plugin:touchbar`). Transitions as in the app's ARCHITECTURE.md section 9: prompt -> `working` (new turn), allowed tool (`onAllowed`, not `onPreTool`, so a denied tool does not count) and post-tool -> `working` (clears `waiting`), notification -> `waiting`, Stop -> `stopped`, SessionEnd -> delete the file. Cursor's existing sessionStart -> `idle`. No write when the session id is `unknown`, for Cursor / Codex duplicate runs (`isDuplicateRun`, already filtered in `hook.ts`), or when `host` is missing.
3. **Ports.** `TouchbarStore` (read previous record, atomic write tmp + rename, delete, list for the sweep) over `Fs` in `infra/`; base `~/.rheingold/touchbar` or env `RHEINGOLD_TOUCHBAR_DIR` (Config flag). `AppStarter` (pid file check, `open -g <bundle>` detached, never awaited) in `infra/`; bundle path from Config (`touchbar.bundle`, default `GITHUB/TouchbarRheingold/build/Touchbar Rheingold.app`; later the package path, slice 1f). The clock is the existing `ctx.clock`.
4. **Start the bar** on a prompt event when `app.pid` is missing or names no live process (`process.kill(pid, 0)` signal-0 probe, no kill), never in a spawned child (`RHEINGOLD_CHILD`), at most once per 10 s (marker file) so a burst of prompts does not start several copies.
5. **Stale sweep** by the writer: on a record create and at most hourly (`v1/.swept`), delete records with `updatedAt` older than 12 h.
6. **Contract fixtures** in `features/touchbar/fixtures/v1/*.json`; the feature test writes records and compares them; the app vendors a copy (`contract/v1/`) and its `check.sh` diffs them.
7. **Host configs (same edit, all four):** Claude `.claude/settings.json` adds `Notification` (matcher `permission_prompt`) and `SessionEnd`; Codex `.codex/hooks.json` adds `PermissionRequest` and `SessionEnd` if its hooks offer them (checked in the slice; missing ones are listed, not faked); Cursor `.cursor/hooks.json` adds `sessionEnd`; Pi has no permission or shutdown event today (its extension forwards none): stale sweep only. No SessionStart for Claude and Codex (the session-gate rule answers it). PostToolUse matchers stay as they are (the user 2026-12-05: the short "needs you" lag after an approval is accepted).
8. **Removal:** delete the `// plugin:touchbar` line and the feature folder; the extra host events stay harmless (no rule handles them). The engine additions stay (additive, documented).

## Options considered

- **The app reads host transcripts itself** (no writer): needs a reader per host for state, not just for Level 2 details; slower and duplicated; rejected in the app's ADR 0002.
- **A separate hook script per host** (like upstream's shell hook): a second hook path beside rheingold, against MEMORY "one entry, rules in features"; rejected.
- **Guess the host from the payload**: wrong for Codex and Pi after the rewrite; rejected.

## Consequences

- Every hook run in the workspace does one small file write (and, on prompts, one pid-file read): a few milliseconds on top of the existing node start; no network.
- The app switches from the legacy claudebar source to the contract directory in the same slice; the upstream global hooks can then be removed by the user.
- Sessions outside the workspace are not written until the global mode (app ADR 0006) is decided; that needs a MEMORY rule change and its own go.
- Known limit (accepted 2026-12-05): a parallel tool call or a background sub-agent event of the same session clears `waiting` while the permission prompt is still open; the slot then shows working until the next permission or stop event.
- Host configs wired 2026-12-05: Claude Notification (`permission_prompt`) and SessionEnd, Cursor sessionEnd, Codex PermissionRequest and SessionEnd (Codex needs the user's `/hooks` re-trust); Pi has neither.
- `HookEvent.host` is available to any future rule (an earned extension point, first user: touchbar).

## Over-engineering check

One feature, two small infra ports, two optional engine handlers. No new package (the app's later package move is slice 1f with its own ADR), no event bus, no daemon.

## Amendment 1 (approved by the user 2026-12-06): optional `model` field

- **Why:** Touchbar Rheingold Level 2 (app ADR 0008) shows model, context and limits per host. Cursor keeps none of these in local files without SQLite or private text, but its hook payloads carry `model` (community reports on Cursor 3.x: common fields `conversation_id`, `model`, `transcript_path`, `cwd`, ...). the user 2026-12-06: Cursor must show details like the other hosts.
- **Decision:** the writer stores `ev.payload.model` (string, trimmed, at most 128 chars) as an optional record field `model`, kept from the previous record when an event lacks it (same rule as `transcript`). Additive inside contract v1: readers that do not know `model` ignore it; no version bump. Written for every host whose payload has it (Claude, Codex payloads may carry it too); only the Cursor reader uses it now.
- **App side:** `SessionRecord.model` decoded; a `CursorReader` (plugin line `// plugin:cursor`) returns `HostDetails(model:)` from the record; context and limits stay unknown for Cursor (chips hidden). A new fixture `cursor-model.json` in rheingold, vendored by the app (check.sh diff).
- **Unverified:** whether every Cursor event carries `model` (some tool events reportedly come with empty ids); the field is optional, so a missing value only hides the MODEL chip.
- **Privacy:** a model id only; no prompt or tool text.

## Amendment 2 (approved by the user 2026-12-06): Cursor folder from `workspace_roots`

Cursor hook payloads carry no `cwd`, so Cursor records had an empty `cwd` and the app's SESSION chip showed no folder. The touchbar rule now takes `cwd` from the payload, else the first string of `workspace_roots`. No contract change (`cwd` already exists). Touchbar Rheingold ADR 0008 amendment 10 reads Cursor's context from its own state database.

## Amendment 3 (approved by the user 2026-12-06): bundle path after the package move

Touchbar Rheingold moves to `.agents/packages/touchbar-rheingold` (its ADR 0009). The starter's default bundle path becomes `.agents/packages/touchbar-rheingold/build/Touchbar Rheingold.app` under the workspace root; env `RHEINGOLD_TOUCHBAR_APP` still overrides it. The path is a literal default plus the env variable (there is no Config key, despite the earlier "Config" wording). A missing bundle stays a silent no-op. The code change lands in slice 1f.3.
