---
type: adr
description: The session feature owns the session state file; other features write only the keys they own, enforced by an owner table on a flat JSON object.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by:
owner: example-architect
---

# 0007. Session state ownership

## Context

Five rules wrote the per-session state file directly, so any rule could overwrite another's keys and no one owned the shape.

## Options

1. Keep free writes - no change, no ownership.
2. A namespaced state shape (one object per feature) - clear ownership, but changes the JSON shape and drops in-flight state.
3. Flat JSON plus an owner table - same file shape; ownership checked on every write.

## Decision

The `session` feature owns the state file; other features patch only their own key.

Decided by the user 2026-11-29: option 3, flat JSON plus an owner table. `SESSION_OWNERS` in `src/kernel/session-owners.ts` maps each `SessionView` key to its feature (`persona`, `firstPrompt`, `touched`, `ending`, `stopBlocks`, `ended`, `child` -> session; `profileUnlocked` -> profile-lock; `mode`, `previousPersona` -> modes; `pendingSpawns` -> spawn). `SessionPort.patch(id, owner, key, value)` in `features/session/store.ts` throws for a wrong owner. Modes set the persona through a `switchPersona` port owned by the session feature.

## Consequences

- No state-shape change, so in-flight sessions keep their state.
- A wrong-owner write is a fault reported by per-rule fail-open (ADR 0005).
- A new key needs an owner entry in `SESSION_OWNERS`.

## Over-engineering check

Earned: five writers on one file.
