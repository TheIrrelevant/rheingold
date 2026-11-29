---
type: architecture
description: Short design of @rheingold/arch-check (ADR 0012 of the rheingold draft, Q7): layers, data flow, Profile B rules and the interpretations taken where the draft is silent.
status: approved-design (ADR 0012); interpretations listed in section 4 wait for the user's check at Checkpoint 0
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
last-change: Profile C check (rheingold close-out C1, the user's go 2026-11-29); earlier: src/plugins/*.ts as entry (rheingold 12d); earlier: create (rheingold pilot S1b)
---

# arch-check architecture

## 1. Shape (Profile C library)

```mermaid
flowchart LR
  cli[entry: cli.ts] --> io[infra: io.ts]
  cli --> check[business: check.ts]
  check --> classify[classify.ts] & rules[rules.ts] & graph[graph.ts] & parse[parse.ts]
  cli --> checkc[business: check-c.ts]
  checkc --> rules & graph & parse
  cli --> agents[agents.ts] & report[report.ts]
```

- Business files (`parse`, `classify`, `rules`, `graph`, `check`, `check-c`, `agents`, `report`) are pure: no `node:` import, no IO. The check takes a `path -> text` map, so tests need no temp folders.
- `io.ts` is the only file reading the disk; `cli.ts` is the only entry. `index.ts` re-exports only.
- Zero dependencies. Derived from Example App `scripts/layers/` (import parsing, per-layer bans), rewritten in TypeScript for Profile B.

## 2. Flow

`cli.ts <dir>` -> read `AGENTS.md` (front matter `profile:`, `## Legacy` list) -> read `src/**/*.ts` -> `checkProfileB` -> text or `--json` report -> exit code.

## 3. Profile B rules (rheingold draft sections 4, 7, 13)

- Classification by file name (draft section 7); an unclassified file not on the legacy list is an error. Entry: `src/server.ts`, `src/hook.ts`, `src/plugins.ts` and `src/plugins/*.ts` (plugin wiring split, the user 2026-11-29).
- `node:` only in infra and entry. Vendor packages only in external (one per file) and entry; `tools.ts` may use the MCP SDK and zod.
- Layer matrix for relative imports, after following `index.ts` re-exports to the defining file: backend -> own backend / business, shared; business -> own business, shared; data -> own business / data, infra, shared; external -> own business, infra, shared; infra -> infra, shared; shared -> shared; entry -> anything.
- No import between features (except from entry). Declared files may not import legacy or unclassified files (entry may). `Fs` / `TempStore` names only in data, external, infra, entry. `index.ts` holds re-exports only.
- 200-line limit (tests included). Value-edge cycles (type-only imports are erased).
- Legacy files: warnings listing their `node:` modules, vendor packages and current-time reads (input for the port plan); cycles of only legacy files warn.

## 3b. Profile C rules (RULE.md 5, the architect's review 2026-11-29)

Roles: `src/index.ts` surface (re-exports only); `src/cli.ts`, `src/main.ts` and AGENTS.md `## Entry` files are entry; AGENTS.md `## Adapters` files are adapters; every other `src/` file is business. Errors: `node:` or vendor value import in business (except an IO-free vendor on the AGENTS.md `## Pure` list); one vendor in two files; business value-importing an adapter or entry (type-only allowed); a package.json export to anything but the surface or an adapter; over 200 lines; a cycle. Stale list entries warn. Clock reads, `process.env` and `require()` are left to review.

## 4. Interpretations (draft silent; confirm at Checkpoint 0)

1. Current-time reads are banned in shared (`kernel`) as well as business (the kernel "imports nothing").
2. Backend may import backend of its own module (`hosts/engine.ts` -> `hosts/reply.ts`).
3. `src/hosts/*` is one module (`hosts`), not a feature; the feature rule does not apply to it.
4. `@rheingold/*` workspace packages count as vendor packages (external layer only).
5. `node:` is banned even as a type import outside infra and entry.
6. Vendor packages are banned in infra (infra = `node:` adapters; vendors live in external).
7. The kernel may name `Fs` / `TempStore` (it declares the ports); the storage-type rule applies to every other module.
8. Type-only cycles (for example the `Payload` cycle C2) are not reported; S3 "no cycles" means value cycles.
9. Re-export following: named imports go to the file defining the name; namespace or unknown names reach every re-export target.

## 5. Not in this package yet

- Git hooks do not run it, so a crash here cannot block commits (risk R2). The rheingold `arch` hook rule (ADR 0013) runs it only for a context note after a write.
- The Profile A classifier.
- Plugin removal checks (leftover imports after a plugin line is removed): covered by the removal tests of the pilot, not by static analysis.
