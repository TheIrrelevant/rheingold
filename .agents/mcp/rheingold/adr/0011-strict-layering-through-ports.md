---
type: adr
description: Strict layering through ports - system ports in kernel/ports.ts implemented in infra, shared ports in the kernel, feature ports with their consumer, adapters wired only in the entries and src/plugins.ts.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0011. Strict layering through ports

## Context

the user's Q3 decision (strict RULE.md section 1, ADR 0008 rejected) means business code may not touch files, time, paths, processes or vendor packages. A grep of the source mapped every such use to a port.

## Options

1. Allowances per layer (ADR 0008) - rejected.
2. Ports for every IO use, adapters wired in one place - more files and parameters; every layer rule checkable.

## Decision

System ports in `kernel/ports.ts`, implemented in `infra/`; shared ports (`SessionPort`, `EditSnapshot`) in the kernel (the draft's `Catalog` port was not built, see below: no second user earned it), implemented by feature data or `hosts/snapshot.ts`; feature ports with their consumer, implemented structurally by data or external; adapters wired only in `src/plugins.ts`; `index.ts` is a re-export surface; current time only through `Clock`; `node:` only in infra and entry; `Fs` / `TempStore` only in data, external, infra, entry.

As built:
- System ports: `Paths`, `Clock`, `Hash`, `Log`, `Fs`, `TempStore`, `Git`, `Calendar`, `Transcript`, `UsageSnapshot`, `Pinger`, `Config`; plus `SessionPort` (`features/session/store.ts`), `EditSnapshot` (`hosts/snapshot.ts`) and `HostDeps` (`Paths` + `EditSnapshot`, for `hosts/codex.ts` and `hosts/pi.ts`).
- There is no kernel `Catalog` port: persona checks are feature data adapters (`createPersonaExists` in session, `createPersonaCheck` in spawn), and session reads the workspace, handoff and plan features through the `BeginSources` port wired in `src/plugins.ts`.
- `Ctx` (`kernel/plugin.ts`) carries `config`, `paths`, `clock`, `hash`, `log` only; `SessionPort` is not on it. `Infra` carries `fs`, `calendar`, `load`; `HookInfra` adds `temp`, `git`, `transcript`, `usage` and is built by `hookInfra` in `src/plugins.ts`.
- Adapters are also constructed in `src/server.ts` and `src/hook.ts` (entry).

## Consequences

- `check:arch` enforces the matrix, `node:`, vendor, storage-type and clock rules; it reports 0 errors.
- Tests run business logic on in-memory fakes (`infra/fakes.ts`).

## Over-engineering check

Earned: the user's Q3 decision, and the second deployment needs IO behind one boundary.
