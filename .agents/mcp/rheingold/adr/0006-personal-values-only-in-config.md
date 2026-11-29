---
type: adr
description: Neutral defaults in infra/config.ts; workspace values in rheingold.config.json (superset of the public key set); environment flags read once into config.flags.
status: accepted (the user 2026-11-29), with one exception: the content file format keys in features/content-band (lizzy, lizzy-gate, Notes / Lizzy) stay in code
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0006. Personal values only in config

## Context

User name, VAULT folder names, the blocked-character preset, node path, mode personas and band owners were literals across the code, which blocks the public copy (ADR 0001).

## Options

1. Keep literals and sanitize at sync time - fragile, every new literal is a leak.
2. A `Config` port with neutral defaults and a workspace config file - one place for personal values; the code stays the same in both copies.

## Decision

Neutral defaults in `infra/config.ts`; workspace values in `rheingold.config.json` at the workspace root (a superset of the public `.example` key set); the F8 environment flags read once into `config.flags` (names unchanged); hard profile fallback on a config fault. Rollout: port and config first, call sites switch when their feature moves.

Decided by the user 2026-11-29: the content file format keys in `features/content-band` (role `lizzy`, stage `lizzy-gate`, section `Notes / Lizzy`) stay fixed in code on purpose. They are the one deliberate exception to "personal values only in config".

As built: `createConfig` never throws. A missing config in a workspace that has `.agents/personas`, or a broken file, yields the neutral defaults plus `Config.warning`; the `config-warning` hook rule then adds a note to every prompt. It does not restore the guards: there is no hard profile fallback, and `session_begin` has no `configWarning` key.

## Consequences

- The public copy ships only `rheingold.config.example.json`.
- While the config is missing or broken, the profile lock, vault naming and content band watch the default folders, not this workspace's; the prompt note says so.

## Over-engineering check

Earned: a second deployment (the public copy) with different values.
