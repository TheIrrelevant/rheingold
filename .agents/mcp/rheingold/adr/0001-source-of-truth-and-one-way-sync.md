---
type: adr
description: The private package .agents/mcp/rheingold is the only source; GITHUB/Rheingold is the same code minus personal data, fed by a one-way sanitizing sync.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0001. Source of truth and one-way sync

## Context

Two copies exist: the workspace package `.agents/mcp/rheingold` (personal data in config and wiring) and the public `GITHUB/Rheingold`. Edits in both drift apart, and a careless copy leaks personal values.

## Options

1. Two independent repos, each edited on its own (fork) - free to diverge, but every fix is done twice and drift is certain.
2. One private source and a one-way sanitizing sync - one place to edit; the public copy needs a sync script and a leak scan.

## Decision

Decided by the user 2026-11-29 (Q5): `.agents/mcp/rheingold` is the only source. `GITHUB/Rheingold` is the same code minus personal data, fed by a one-way sanitizing sync script (copies `src/`, drops workspace-only plugin lines, ships config only as `.example`, rewrites header model ids, runs a leak scan and refuses to write on a hit). No fork, no edits in the public repo; a plugin missing there enters the private source first.

## Consequences

- Personal values must live only in config (ADR 0006) so the sync is a copy plus a config swap.
- The sync script is a separate plan item after the pilot (S12); it is not part of this package yet.

## Over-engineering check

Earned: a second consumer (the public repo) already exists and has drifted once.
