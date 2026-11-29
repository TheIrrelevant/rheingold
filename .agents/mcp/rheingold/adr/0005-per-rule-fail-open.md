---
type: adr
description: A throwing hook rule is skipped and reported; the other rules still run.
status: accepted (the user 2026-11-29), behaviour change
date: 2026-11-29
approved-by:
owner: example-architect
---

# 0005. Per-rule fail-open

## Context

A broken hook must never block work. Fail-open used to be one try/catch around the whole run, so one throwing rule switched every other rule off for that event.

## Options

1. One outer catch only - simple, but one fault disables all guards.
2. Per-rule isolation plus the outer catch - the other guards keep working; faults are reported per rule.

## Decision

A throwing rule is skipped and reported; the others still run.

As built: `runHook` in `src/hosts/engine.ts` guards every handler call; a throw is reported through `Log` (stderr) with the rule id and handler and counts as allow / no text. `hookEngine` in `src/plugins.ts` also leaves out a rule whose factory throws, reported the same way. `src/hook.ts` keeps its outer catch for anything outside the engine.

## Consequences

- Behaviour change: before, a throw allowed the whole event; now only the faulty rule is skipped.
- A wrong-owner session write (ADR 0007) throws and is reported, not fatal.

## Over-engineering check

Earned by the top quality attribute, reliability of the gate.
