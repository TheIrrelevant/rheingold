---
type: adr
description: Host-neutral, versioned JSON state contract, one file per session under ~/.rheingold/touchbar/v1/sessions, written only by the rheingold touchbar feature and read by the app.
status: approved
date: 2026-12-05
owner: example-architect
last-updated: 2026-12-05
last-model: claude-opus-5-5 (example-architect)
last-change: approved by the user 2026-12-05 ("approve architecture"); moved to GITHUB/TouchbarRheingold
---

# 0002. State contract v1 and its location

## Context

The writer is TypeScript (rheingold hook engine), the reader is Swift. Four hosts, several concurrent sessions, sessions inside and outside the workspace. Upstream's format (`state since workStart updated tool` in `~/.claude/claudebar/sessions/<id>`) has no host, no version, no cwd and lives under a Claude folder. RULE.md 2: one writer per file family, others read through the owner's contract.

## Options

1. **Reuse upstream's line format and folder** - zero app change for Claude; no host or version field, Claude-owned folder, ties us to upstream forever.
2. **One shared state file (all sessions in one JSON)** - one read for the app; concurrent hook processes race on one file, needs locking.
3. **One JSON file per session in a versioned host-neutral folder** - atomic rename per file, no locking, easy staleness per file; the app reads a directory.
4. **Socket / XPC from hook to app** - live push; the hook fails when the app is down, and a long-lived listener adds complexity.

## Decision

Option 3. Location `~/.rheingold/touchbar/v1/sessions/<host>.<session>.json` (base overridable by Config / env `RHEINGOLD_TOUCHBAR_DIR`; `~/.rheingold/` is already the home for pings). Fields, transitions and reader rules are in ARCHITECTURE.md section 9. Key rules:

- The writer stores facts (`phase`, `phaseSince`, `turnStartedAt`, `updatedAt`), never derived mascot states; decay (done -> ready, stuck working) is pure reader logic.
- Version in the folder (`v1`) and in the record (`"v": 1`); only additive optional fields inside v1; a break writes `v2/` beside `v1/` for one release.
- Epoch milliseconds, atomic write (tmp + rename), session ids reduced to `[A-Za-z0-9_-]`.
- The writer owns stale cleanup (12 h, on SessionStart and at most hourly); the app never deletes.
- Contract tests: shared fixtures. The rheingold feature owns `features/touchbar/fixtures/v1/*.json`; the app vendors a copy in `contract/v1/` and `check.sh` diffs them.

## Consequences

- Any future reader (a menu, a widget, a status line) can use the same files.
- rheingold needs a new feature, engine additions (`host`, `onNotification`, `onSessionEnd`) and its own ADR 0015 at slice 1d.
- Until 1d the app reads upstream files through `LegacyClaudebarSource` (Claude only); that adapter is deleted in 1d.
- Records contain paths and ids, never prompt text.

## Over-engineering check

The version folder costs one path segment and makes later changes safe for two independent repos; no schema library, plain Codable / JSON.parse.
