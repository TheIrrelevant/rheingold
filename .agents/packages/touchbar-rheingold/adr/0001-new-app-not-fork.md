---
type: adr
description: Touchbar Rheingold is a new app written from scratch in the workspace architecture; upstream nokzon/touchbar-claude is a reference only.
status: approved
date: 2026-12-05
owner: example-architect
last-updated: 2026-12-05
last-model: claude-opus-5-5 (example-architect)
last-change: approved by the user 2026-12-05 ("approve architecture"); moved to GITHUB/TouchbarRheingold
---

# 0001. New app from scratch, not a fork

## Context

the user wants live state for four hosts (Claude Code, Codex, Cursor, Pi), one mascot per host, a white Warbler R in the Control Strip and a bar that survives app switches. Upstream nokzon/touchbar-claude (MIT, about 1,600 lines in three Swift files, `main.swift` 502 and `Mascot.swift` 771 lines) is Claude-only: a five-field text line per session under `~/.claude/claudebar/`, one global mood, Claude-specific details, a `pkill` uninstall. It breaks the 200-line limit, has no layers and no tests. the user decided on 2026-12-05: no fork.

## Options

1. **Fork upstream and patch** - fastest first result; inherits monolithic files, a Claude-shaped state format and a `pkill` uninstall; every upstream pull conflicts with our changes.
2. **Keep upstream unmodified and feed it from our hooks** (the earlier plan 15 idea) - no Swift work for Level 1; but one mood for all hosts, no per-host mascots, no R tray, no Level 2.
3. **New app from scratch, upstream as a reference** - more work up front; layered, testable, host-neutral, our naming and uninstall rules.

## Decision

Option 3. Touchbar Rheingold is written new under `GITHUB/TouchbarRheingold`, Profile A-small, following this ARCHITECTURE.md. Upstream stays installed in `Tools/` until slice 1b replaces it on the bar. We study upstream for the private API calls and edge cases (screenshot step-aside, pid walk), but write our own code. Any verbatim copy keeps the MIT notice (file header and `THIRD-PARTY-NOTICES.md`).

## Consequences

- Easier: per-host state, tests without AppKit, a contract other tools can read, clean uninstall.
- Harder: we re-learn private API quirks upstream already solved; Level 1 for Claude must not regress (the legacy source in 1b keeps Claude state visible until 1d).
- Update: plan item 15 text (it still describes the unmodified-upstream route).

## Over-engineering check

Earned: four hosts are the second, third and fourth implementations the upstream shape cannot hold. Structure stays at five SwiftPM targets, no plugin list before 1e.
