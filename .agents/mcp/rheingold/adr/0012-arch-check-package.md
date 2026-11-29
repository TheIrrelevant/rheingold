---
type: adr
description: The arch-check package (.agents/packages/arch-check, Profile C, zero dependencies) checks the Profile B rules; the check:arch script runs it at every checkpoint.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0012. arch-check package

## Context

Strict layering (ADR 0011) is only real if a tool checks it. Example App has layer scripts, but they are not reusable as a package and do not know Profile B.

## Options

1. Review by hand at checkpoints - no tool, misses drift.
2. A small checker package derived from the Example App layer scripts, with a Profile B classifier.

## Decision

`.agents/packages/arch-check`, Profile C, zero dependencies, derived from the Example App layer scripts; Profile B classifier and rules; `check:arch` script in the rheingold package; built before Checkpoint 1, run at every checkpoint; later the per-write `arch` hook rule. It has its own `ARCHITECTURE.md` and `AGENTS.md` (Q7).

As built: `npm run check:arch` runs `.agents/packages/arch-check/src/cli.ts` on this package. It classifies files by name (in `src/hosts/` only `index.ts`, `snapshot.ts`, `engine.ts`, `reply.ts`, `codex.ts`, `pi.ts`), applies the layer matrix after following `index.ts` re-exports, and checks `node:`, vendor, feature edges, storage types, clock reads, surfaces, value-edge cycles and the 200-line limit. The legacy list is empty. The per-write `arch` rule is not built.

## Consequences

- Every checkpoint needs `check:arch` at 0 errors; the plan does not move past a failed one.
- A file whose name matches no Profile B slot and is not on the legacy list is an `unclassified` error, so the layout stays closed.

## Over-engineering check

Earned: a second user of the same rules (every Profile B repo), and the rule is too detailed to review by hand.
