---
type: agents
description: Entry guide for AI agents working in the Touchbar Rheingold repository (macOS menu bar app that shows AI agent state per host on the Touch Bar).
profile: A
kind: app
layer: entry
last-updated: 2026-12-06
last-model: example-engineer(claude-opus-5-5)
last-change: kind app, package path (ADR 0009); earlier: no login item, --quit and idle quit (ADR 0007), contract v1 reader (slice 1d)
---

# Touchbar Rheingold -- Agent Guide

Read the workspace `MEMORY.md` first, then this file, then `ARCHITECTURE.md` and the ADRs in `adr/`.
Local working notes live in `docs/` (gitignored).

## Layout (SwiftPM targets = layers)

- `Sources/TouchbarCore` -- business + shared: contract decoding, status aggregation, bar policy, ports, glyph data. Foundation only.
- `Sources/TouchbarData` -- data: contract v1 session directory reader / watcher, host readers (Level 2). Depends on Core.
- `Sources/TouchbarPlatform` -- external + infra: the private DFRFoundation adapter (`PrivateTouchBar.swift`, the only file with `dlsym` / `DFR`), app activation, screenshot watcher, app focus. Depends on nothing of ours.
- `Sources/TouchbarUI` -- frontend: bar, tray R, mascots, menu. Depends on Core.
- `Sources/TouchbarRheingold` -- entry: composition root, plugin lists, CLI flags (`--quit`, `--self-test`), pid file and idle quit (ADR 0007).

Never import upward; Platform and UI never see each other except through closures wired in the entry.

## Public API

The state contract v1 (`ARCHITECTURE.md` section 9, `adr/0002`): files in `~/.rheingold/touchbar/v1/sessions/`, written only by the rheingold `touchbar` feature, read by this app.

## Working Rules

- One slice at a time (`ARCHITECTURE.md` section 15); wait for the user's go before the next.
- Every source and script file starts with a metadata header in the first 20 lines (`// @file`, `// @description`, `// @layer`); Markdown uses YAML front matter. `// swift-tools-version:` stays on line 1 of `Package.swift`.
- No file over 200 lines; split by responsibility.
- No `pkill`, `killall` or `launchctl` in scripts; the app quits itself (`--quit`, `--uninstall`).
- Code copied verbatim from upstream nokzon/touchbar-claude (MIT) keeps the MIT notice in its header and is listed in `THIRD-PARTY-NOTICES.md`.
- Update `CHANGELOG.md` before every commit (git hook).

## Test command

`swift build` and `swift test` (Swift Testing); `scripts/check.sh` for line limits, headers, import allowlist and the private API grep. Runs follow the workspace preferences (the user or end of slice).
