---
type: adr
description: One-time tarball, then a nested git repo in .agents/mcp/rheingold with a private GitHub remote, a tag per pilot step, and a reset command as bail-out.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0002. Rollback and backup for the pilot

## Context

The refactor touches every hook rule; a wrong deny locks every host and an import error blocks git commits in every GITHUB repo. The package had no history of its own, and its source holds personal data.

## Options

1. Workspace history only - no per-step rollback of the package alone.
2. Nested git repo with a private remote and a tag per step - precise rollback and offsite backup; the remote must be verified private.

## Decision

Decided by the user 2026-11-29 (Q1, Q6): a one-time tarball before the first step, then a nested git repo in `.agents/mcp/rheingold` with a **private** GitHub remote (created with `gh repo create --private`, visibility checked before the first push), one tag per step, and `git reset --hard <tag> && git clean -fd` as the user's bail-out.

## Consequences

- Every commit in the package stages `CHANGELOG.md` (git hook rule).
- A reset restores the package only, not the workspace `rheingold.config.json`, `.agents/packages/arch-check`, MEMORY.md edits or tmpdir session state.
- The remote must stay private; no push to any other remote.

## Over-engineering check

Earned by risk: the pilot changes the runtime every host depends on.
