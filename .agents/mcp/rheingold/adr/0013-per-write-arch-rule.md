---
type: adr
description: The per-write `arch` hook rule (RULE.md 9.2, workspace plan 12d) - three denies (status approved without the user's turn approval, package.json without a declaring AGENTS.md, first source in a new repo without an approved ARCHITECTURE.md) and post-write arch-check notes for Profile B packages.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-engineer
---

# 0013. Per-write arch rule

## Context

RULE.md 9.2 lists what the hook checks on each write; until now only `check:arch` at checkpoints existed (ADR 0012, "per-write rule later"). Drift found only at a checkpoint costs a whole phase; some writes (a fake approval, an undeclared package, a repo started without a design) should never land.

## Options

1. Checkpoints only - cheap, but approvals and new packages slip through between checkpoints.
2. Deny every arch finding per write - blocks normal mid-refactor states (RULE.md 9.1: writes stay flexible).
3. Deny only the three governance writes, and report layer findings as a note after the write.

## Decision

Option 3, as one `arch` feature (`src/features/arch/`) with one hook rule after `vault` in `HOOK_RULES`, built in four slices:

1. **12d-1** `status: approved` in a markdown write passes only in a turn whose user text contains "approve architecture" (per-turn flag, session key `archApproved` owned by `arch`, read only from `PromptEvent.prompt`, never from hand-backs).
2. **12d-2** A new `package.json` under `GITHUB/` or `.agents/` is denied unless its folder has an `AGENTS.md` with a `profile:` line.
3. **12d-3** A source write in a repo under `GITHUB/` that has no commit yet is denied unless the repo root has `ARCHITECTURE.md` with `status: approved`. Existing repos are not affected.
4. **12d-4** After a Write / Edit of a `.ts` file in a package whose `AGENTS.md` says `profile: B`, the arch-check findings for that file come back as a context note (no deny). arch-check is reached only through `features/arch/external.ts` (vendor rule).

Each slice has smoke tests; a throwing rule fails open (ADR 0005).

## Consequences

- An approval needs the user's own words in that turn; agents cannot approve for the user.
- New packages and new repos start declared and designed.
- Layer drift shows right after the write that caused it, without blocking.
- One more rule in `HOOK_RULES` (12); the session owner table gains `archApproved`.

## Over-engineering check

Earned: RULE.md 9.2 already requires these checks, the logic exists in arch-check, and the per-turn flag reuses the profile-unlock pattern.
