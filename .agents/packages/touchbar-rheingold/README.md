---
type: readme
description: Touchbar Rheingold - what it is, how to build, install and remove it.
last-updated: 2026-12-06
last-model: example-engineer(claude-opus-5-5)
last-change: package in the rheingold workspace, details on long-press, licence line (ADR 0009)
---

# Touchbar Rheingold

A macOS menu bar app for the MacBook Pro Touch Bar. A white "R" sits in the Control Strip; tap it and the bar shows one mascot per AI agent host (Claude Code, Codex, Cursor, Pi) with its state: ready, working, needs you, done. The bar stays on the Touch Bar across app switches.

State comes from the rheingold hook engine, which writes one JSON record per session to `~/.rheingold/touchbar/v1/sessions/` (see `ARCHITECTURE.md` section 9).

Long-press a host slot for its details: model, context, plan usage and session (ADR 0008). Claude reads its transcript and `~/.claude/usage-snapshot.json`; Codex its rollout; Pi its session file; Cursor its local state database (numbers only, no conversation text).

The PLAN USAGE chip for Claude needs `~/.claude/usage-snapshot.json`, which this package does not write: a Claude Code status line script that stores the status line JSON's `rate_limits` there (`{at, rate_limits}`) turns it on. Without it the chip stays hidden.

## Build and run

Not an application install (ADR 0007): an info bar that shows while agents work.

```sh
cd .agents/packages/touchbar-rheingold
scripts/bundle.sh                       # quits a running copy, builds build/Touchbar Rheingold.app (ad-hoc signed)
open -g "build/Touchbar Rheingold.app"  # optional: the rheingold touchbar hook rule starts it on the first prompt
build/Touchbar\ Rheingold.app/Contents/MacOS/TouchbarRheingold --quit
```

It quits itself after 10 minutes without a live agent session. To remove it, delete the bundle and `~/.rheingold/touchbar`.

Requirements: macOS 14+, a Touch Bar, Swift (Command Line Tools are enough). Without a built bundle the hook rule does nothing. The tray R falls back to a system serif R when `Resources/r-glyph.json` is absent (it is not shipped).

Licence: the licence of the repository this package ships in (see its `LICENSE`). The code ported from nokzon/touchbar-claude stays under its MIT licence; `THIRD-PARTY-NOTICES.md` lists those files.
