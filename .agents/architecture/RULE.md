---
type: architecture-rule
description: Workspace architecture rule (MEMORY Working Rule 8 details) - Layered Modular + Clean + Feature-based + Plugin architecture, three profiles, doc-before-code gate, enforcement split. Binding for every repo and package once declared.
owner: example-architect
last-updated: 2026-11-29
status: approved (the user, 2026-11-29; MEMORY Working Rule 8)
depends: [../../MEMORY.md, ../../docs/architecture/2026-11-29-architecture-study.md, ../../docs/architecture/ARCHITECTURE-TEMPLATE.md]
---

# Workspace architecture rule

Source: the user's spec (2026-11-29), the architect's study `docs/architecture/2026-11-29-architecture-study.md` (gaps G1-G18, research R1-R10) and the user's answers of 2026-11-29. Reference model for Profile A: Example App v3 (`docs/example-app/P1-ARCHITECTURE-*.md`).

## 1. Layers and dependency direction

| Layer id | Holds | May import |
|---|---|---|
| `entry` | composition roots (`server.ts`, `hook.ts`, `main.tsx`), plugin lists | everything below; the only place that wires plugins |
| `frontend` | UI components, views, UI state | `business` (through contracts), `shared` |
| `backend` | transport only: HTTP routes, MCP tool registration, CLI commands, host adapters | `business`, `shared` |
| `business` | domain rules, use cases, pure functions, ports | `shared` only; no framework, no `node:` IO, no React, no SDK |
| `data` | repositories, file / DB access implementing ports | `business` (ports, types), `infra`, `shared` |
| `infra` | fs, process, git, network, native bridges, config, secrets | `shared` |
| `external` | one adapter per third party, implementing a port | `business` (ports), `infra`, `shared` |
| `shared` | kernel: contracts, types, tiny pure helpers, typed errors | nothing above |

Dependencies point inward only. No cycles between packages or features. Clean independence is required for `business`; `frontend` uses its UI framework and `backend` its transport SDK directly (no wrappers "for later").

## 2. Features (primary axis)

Features are vertical slices; layers live inside a feature. Global layer folders only for cross-cutting platform code. Anatomy is a menu, a segment exists only if the feature has that concern:

```
<features>/<feature>/
  index.ts        public entry, the only file other features import (contracts/ when it grows)
  manifest.ts     plugin descriptor (id, requires), only if on a plugin list
  contracts/      public types + ports, only once a second feature imports it
  application/    use cases, pure rules (business)
  state/  ui/     frontend only
  io/ or store.ts data access (data)
  tools.ts        MCP / HTTP / CLI registration (backend)
  rules.ts        hook rules (Profile B)
  *.test.ts       colocated tests
```

- No deep imports into another feature. Delete test: removing the folder and its plugin-list line breaks nothing else.
- Communication, in order of preference: call the other feature's contract; dispatch a command id `<namespace>.<verb>`; subscribe to an event `<namespace>.<pastTense>`. No shared mutable objects.
- State is owned by one feature. One shell store only for app-wide UI (theme, session, layout), never business data.
- Data ownership: one writer per store or file family; others read through the owner's contract.

## 3. Plugins

- A plugin is a feature or adapter on a static list in the composition root, one line each, ending `// plugin:<id>`. Remove = delete the line and the folder; `check:arch` reports leftovers.
- No runtime loader, no discovery, no third-party code at runtime. A list exists only at two or more implementations of one contract.
- Plugin contracts are small interfaces in `shared` / `contracts` (e.g. `ToolGroup`, `HookRule`, `StylePack`, `ExportTarget`). A throwing plugin is disabled; the rest starts.

## 4. Contracts and cross-cutting

- Ports belong to the consumer: `business` defines the interface, `data` / `infra` / `external` implement it.
- Contracts change additively. A breaking change updates every consumer in the same commit and needs an approved ADR plus a contract test.
- Outside data (HTTP, MCP input, files, vendor APIs) is validated once at the edge; inside, types are trusted.
- Config and secrets only in `infra` behind ports; credentials never reach `business`. Errors typed in `shared`, translated at the edge. Logging is a port.
- Each vendor SDK lives in exactly one adapter.

## 5. Profiles

| | A: UI application | B: MCP server / CLI / hook runtime | C: library |
|---|---|---|---|
| Layers | all eight | all but `frontend` | `business` + `shared` (+ adapters only if it talks to the world) |
| Shape | A-small: one package, layers as folders under `src/`; A-mono: pnpm workspace `apps/ packages/ domain/ features/ plugins/` | one package, `src/features/<f>/{index.ts, tools.ts, rules.ts, logic/, io.ts}` | one package; `src/<capability>/` only at two capabilities |
| Contracts | A-small: `src/shared/types` + feature `index.ts`; A-mono: `packages/core` + feature `contracts/` | `src/kernel/` | exported types in `src/index.ts` |
| Plugins | `plugins.ts` in each composition root, plugin packages in `plugins/` | `src/plugins.ts` (`TOOL_GROUPS`, `HOOK_RULES`) | provider list only at two providers |
| Skipped | A-small: no `contracts/`, manifest, plugin list or `entities/` until earned | no `state/`, `ui/`, manifests, loader | no layer folders, features or lists |

Each package declares in its `AGENTS.md` front matter: `profile: A | B | C`, `layer: <layer id>`, `kind: app | platform | domain | feature | pack | target | integration | library`. Declared = checked; undeclared = legacy (editable, not checked).

## 6. No over-engineering (earn-it triggers)

- `contracts/` only when a second module imports the feature; plugin list only at two implementations; `entities/` only when two features share one; a new package only when a folder needs its own dependencies or release.
- No DI container, no event bus, no runtime plugin loader, no abstract base classes for later.
- Small apps (under ~5k lines) need only the folder convention and a one-page `ARCHITECTURE.md`.

## 7. Tests

| Level | What | Required when |
|---|---|---|
| Unit | `business` code, no IO | every use case and rule |
| Contract | one suite per port, run against every adapter (incl. a fake) | every port with an adapter |
| Composition smoke | each entry starts; registered tools / routes / plugin ids match a snapshot | every composition root |
| Removal | build and smoke with each optional plugin removed | every plugin list |
| E2E | 1-3 critical journeys named in `ARCHITECTURE.md` | Profile A |

Tests are written with the change; running them follows USER-PREFERENCES (the user or CI at the end).

## 8. Doc-before-code gate

- Per repo: `ARCHITECTURE.md` at the repo root (from `docs/architecture/ARCHITECTURE-TEMPLATE.md`): context and layer diagrams, module boundaries, dependency graph, folder tree, contracts and plugin points, technical decisions.
- ADRs in `adr/NNNN-title.md` at the repo root (repo `docs/` is gitignored). Small repos may keep an ADR section inside `ARCHITECTURE.md`.
- Approval: the agent asks the user directly (AskUserQuestion with the document path and a short summary) and writes `status: approved`, `approved-by: the user`, `approved: YYYY-MM-DD` only after the user's explicit yes. No development before that.
- Needs an approved design or ADR first: a new repo; a new package or feature module; a new layer edge or cross-feature dependency; a new plugin list or kind; a new external integration; a breaking contract change.
- Does not: work inside approved boundaries (new component in a feature, bug fix, new use case on existing ports).
- Drift: a change that alters a diagram, boundary or folder tree updates `ARCHITECTURE.md` in the same commit.

## 9. Enforcement

Shared zero-dependency package `.agents/packages/arch-check` (Profile C) holds the logic (classify file, parse imports, layer matrix); the rheingold hook and every repo's `check:arch` script use it.

### 9.1 Architecture checkpoints (the user, 2026-11-29)

Writes stay flexible during development; conformance is enforced at checkpoints in the implementation plan. Every implementation plan (plan.md item or `docs/<project>/` plan) carries checkpoint lines at about **30%, 60% and 90%** of its steps, and one before release:

- At each checkpoint: run `check:arch`, compare the code with the approved `ARCHITECTURE.md` (boundaries, dependency graph, folder tree), the architect or Example Engineer write a short conformance note (on track / drift found, with the list).
- Drift found -> fix it, or record an approved ADR that changes the design, before the next phase starts. The plan does not move past a failed checkpoint.
- The release checkpoint must be clean: no open violations, `ARCHITECTURE.md` matches the code.

### 9.2 Checks

| Check | Per write (hook) | Checkpoint (30 / 60 / 90 %, release) |
|---|---|---|
| Import direction between layers (added lines) | warn | deny |
| Cross-feature import bypassing `index.ts` / `contracts/` | warn | deny |
| Banned libraries per layer (React / `node:` in business, SDK outside its adapter) | warn | deny |
| Package cycles, undeclared deps, leftover imports after plugin removal | - | deny (`check:arch`) |
| New `package.json` without `AGENTS.md` declaring `profile` | deny | deny |
| New repo: first source write without approved `ARCHITECTURE.md` | deny | deny |
| Existing repo without `ARCHITECTURE.md` | - | warn until migrated |
| `status: approved` written without the user's yes in that turn | deny | - |
| Granularity, boundary quality, earned abstractions, ADR quality | review | review |

Only declared packages are checked. Like every rheingold hook, a crash reports to stderr and allows; each rule has a smoke case so a silent fail-open is noticed.

## 10. Migration

New repos, packages and features follow the rule at once. Existing code joins package by package when it is next refactored, by declaring `profile:`. Order: rheingold MCP first (own review at refactor start), Example App through its v3 plan, other repos when they become active, each as its own plan item.
