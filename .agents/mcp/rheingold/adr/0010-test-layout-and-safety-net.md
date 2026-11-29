---
type: adr
description: Colocated tests, a recursive test glob, and a composition smoke for both entries before any move.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0010. Test layout and safety net

## Context

The refactor moves every file; the existing tests imported the old flat files, and nothing checked the composed server or hook entry.

## Options

1. Move tests with each file only - no check of the composed entries.
2. Colocated tests plus a composition smoke for both entries, written before the first move.

## Decision

Colocated tests, a recursive test glob, and a composition smoke for both entries before any move.

As built: unit tests sit next to the code (`features/*/logic.test.ts`, `kernel/`, `infra/`, `hosts/`). `src/server.test.ts` compares the tool list over stdio with a snapshot; `src/hook.test.ts` runs every argv mode. The older integration tests `src/*.test.ts` call legacy signatures through the test kits in `src/testkit/` (test files without tests; config fixture `src/testkit/config.test.ts`). The `npm test` glob is `src/*.test.ts` plus `src/{features,kernel,infra,hosts}/**/*.test.ts`, not `src/**/*.test.ts`, so the kits are not run on their own.

## Consequences

- Tests run only at checkpoints with the user's go.
- The hook tests never read the live workspace config; the server smoke starts on the real workspace root.

## Over-engineering check

Earned by risk: a broken hook entry blocks every host and every git commit.
