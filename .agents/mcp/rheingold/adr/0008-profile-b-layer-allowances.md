---
type: adr
description: Rejected - proposed allowances to the Profile B layer rules (tools and rules calling io, mixed single-file features, node:path in business). Replaced by ADR 0011.
status: rejected
date: 2026-11-29
approved-by:
owner: example-architect
---

# 0008. Profile B layer allowances

## Context

Strict layering (RULE.md section 1) roughly doubles the file count. Three allowances were proposed to keep the package smaller.

## Options

1. Allowances: (a) `tools.ts` / `rules.ts` may call `io` of the same feature; (b) mixed single-file features classified by `@layer`; (c) `node:path` in business.
2. Strict RULE.md section 1, no allowances - one rule for every repo, more files.

## Decision

Rejected by the user 2026-11-29 (Q3): strict RULE.md section 1, no allowances. Tools and rules never do IO themselves (data layer behind a port), mixed single-file features split by layer, business imports no `node:` module (paths through the `Paths` port). Replaced by ADR 0011.

## Consequences

- `check:arch` enforces RULE.md section 1 as written.
- About 130 source files instead of 46 (cost accepted by the user, Q8).

## Over-engineering check

n/a - rejected.
