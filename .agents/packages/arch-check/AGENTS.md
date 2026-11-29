---
type: package-guide
description: Purpose, profile, public API, dependencies, file map and test command of @rheingold/arch-check.
profile: C
layer: business
kind: library
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
last-change: Profile C check, kind library, Adapters list (rheingold close-out C1); earlier: create (rheingold pilot S1b, ADR 0012)
---

# @rheingold/arch-check

## Purpose

Checks a workspace package against `.agents/architecture/RULE.md` section 1 by import analysis. It knows Profile B (server / CLI / hook runtime, the rheingold MCP) and Profile C (library: spawn, chess, arch-check itself); the Profile A classifier joins when its pilot starts. Design: `ARCHITECTURE.md`.

## Public API

- `checkProfileB({ files, legacy, maxLines? })` -> `Report` (`findings`, `cycles`, counts). Pure: file texts in, report out.
- `checkProfileC({ files, legacy, adapters, entries, pure?, exports?, maxLines? })` -> `Report`. Pure.
- `classifyB(rel)`, `classifyC(rel, adapters, entries)`, `parseImports(text)`, `readAgents(text)`, `renderReport(name, report)`.
- CLI: `node --experimental-strip-types .agents/packages/arch-check/src/cli.ts <packageDir> [--json]`; exit 0 clean, 1 errors, 2 usage or undeclared profile.

## Use in a package

1. The package `AGENTS.md` front matter declares `profile: B` or `profile: C`.
   Profile C also lists `## Adapters` (the only files that may import `node:` or a vendor package, one adapter per vendor) and, beyond `src/cli.ts` / `src/main.ts`, any `## Entry` files, and under `## Pure` the IO-free vendor packages business may import (one importing file each); everything else under `src/` is business, and `src/index.ts` only re-exports.
2. Files not yet moved stay on its `## Legacy` list (one backticked `src/...` path per bullet). They are reported as warnings, never errors; a stale entry warns.
3. Script `check:arch` in the package runs the CLI on `.`.

## Adapters

- `src/io.ts`

## Dependencies

None (Node >= 22.13 with `--experimental-strip-types`).

## File Map

- `src/parse.ts` - import parser (names, type-only), comment stripping, current-time reads, re-export-only check
- `src/classify.ts` - Profile B path -> layer and module
- `src/rules.ts` - per-file layer rules, legacy notes
- `src/graph.ts` - relative resolution, index.ts re-export following, cycles
- `src/check.ts` - Profile B check over a file set
- `src/check-c.ts` - Profile C check (roles surface / entry / adapter / business)
- `src/agents.ts` - AGENTS.md front matter and the Legacy, Adapters and Entry lists
- `src/report.ts` - text report
- `src/io.ts` - reads AGENTS.md, src/ and package.json exports (adapter)
- `src/cli.ts` - entry
- `src/index.ts` - public surface
- `src/check.test.ts` - fixture negative controls (Profile B)
- `src/check-c.test.ts` - fixture negative controls (Profile C)

## Test

`npm test` in this folder.
