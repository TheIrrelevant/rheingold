---
type: adr
description: Profile B folder layout kernel/ infra/ hosts/ features/ with frozen entries src/server.ts and src/hook.ts; one file or folder per layer inside a feature.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0003. Profile B layout

## Context

The package grew as flat `src/*.ts` files plus `src/hooks/*`, with mixed concerns per file and two import cycles. RULE.md requires one profile per repo and layered, feature-based code.

## Options

1. Keep the flat layout and document it - no move cost, but layers stay implicit and unchecked.
2. Profile B layout with layers as folders and names - a one-time move; arch-check can classify every file by name.

## Decision

`src/kernel/`, `src/infra/`, `src/hosts/`, `src/features/<feature>/`, with the entries fixed at `src/server.ts` and `src/hook.ts` (plus `src/plugins.ts`). Inside a feature, one file or folder per layer (`tools`, `rules`, `handler` backend; `logic`, `logic/*` business; `io`, `io/*`, `store` data; `external` external; `index` surface). A single-file module only when it holds exactly one layer.

As built: the only single-file module is `features/example-app.ts` (external). `git-hooks` and `pings` hold business logic only and are called by `src/hook.ts`; no `handler.ts` exists.

## Consequences

- About 130 source files instead of 46; each file stays under 200 lines.
- The layer of a file is visible from its path, so `check:arch` needs no per-file annotation.

## Over-engineering check

Earned by size (about 4,600 lines, 18 feature folders) and by the second consumer of the layout (the public copy, ADR 0001).
