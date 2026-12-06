---
type: adr
description: Touchbar Rheingold is not installed as an application; it is an info bar that rheingold starts when an agent session runs, and it quits itself when no session is live. Replaces the install / login item part of ADR 0004 and ARCHITECTURE.md section 11.
status: approved
date: 2026-12-05
owner: example-engineer
last-updated: 2026-12-05
last-model: example-engineer(claude-opus-5-5)
last-change: approved by the user 2026-12-05 ("approve architecture")
---

# 0007. No install: rheingold starts the info bar

## Context

ADR 0004 and ARCHITECTURE.md section 11 planned `install.sh` (copy to `~/Applications`), an Open at Login item (SMAppService, LaunchAgent fallback) and `uninstall.sh`. the user decided on 2026-12-05: Touchbar Rheingold must not be an application install. It is an info bar that lives with the rheingold MCP and shows while agents work.

A process is still needed: drawing on the Touch Bar takes a long-running AppKit process with the private system modal API, which a Node MCP server cannot host, and one bar must serve every host session at once. So the `.app` bundle stays, but nobody installs it.

## Options

1. Keep install + login item (ADR 0004 as approved). Always on, but an app install the user does not want.
2. The MCP server process draws the bar. Not possible: Node has no AppKit, and the server lives and dies with one host session.
3. The bundle stays inside the repo (`build/`), later the rheingold package (slice 1f); the rheingold `touchbar` rule starts it when a session starts working and it is not running; the app quits itself when no live session remains.

## Decision

Option 3.

- **Start:** the rheingold `touchbar` feature (slice 1d) runs `open -g <bundle>` (background, no focus) on UserPromptSubmit when no instance runs (check by bundle id through a pid file in `~/.rheingold/touchbar/app.pid`, no process scan); skipped in spawned children. Until 1d the user starts it by hand.
- **Idle quit:** when the snapshot has had no live session for 10 minutes, the app removes its tray item and terminates itself. The next prompt in any host starts it again.
- **Quit on request:** `TouchbarRheingold --quit` posts a distributed notification; the running instance terminates itself (no kill, no launchctl). Used before a rebuild replaces the bundle.
- **Dropped:** `install.sh`, `uninstall.sh`, Open at Login, SMAppService, LaunchAgent, `--uninstall`. Removing it is deleting the bundle and `~/.rheingold/touchbar`.
- **Location of the bundle:** `GITHUB/TouchbarRheingold/build/Touchbar Rheingold.app` until 1f; since 1f.2 `.agents/packages/touchbar-rheingold/build/Touchbar Rheingold.app` (ADR 0009). The start path is one config value in the rheingold feature.

## Consequences

- Nothing on the Touch Bar while no agent works: intended (an info bar, not a resident app).
- Sessions outside the workspace do not start the bar until the global mode (ADR 0006) is decided; if the bar is already running they still show once 1d writes their records.
- A rebuild must `--quit` the running copy first; `bundle.sh` does it.
- ARCHITECTURE.md section 11, the folder tree (`install.sh`, `uninstall.sh`) and slice 1b.3 change accordingly once this ADR is approved; ADR 0004 keeps its build part (SwiftPM + bundle script + ad-hoc signing).

## Over-engineering check

Smaller than ADR 0004's install path: one pid file and one idle timer instead of two scripts, a login item and a fallback.
