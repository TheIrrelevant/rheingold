---
type: adr
description: Chess and Example App are TOOL_GROUPS lines in src/plugins.ts; core never imports them.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by: the user
owner: example-architect
---

# 0009. Optional integrations as plugins

## Context

Chess and the Example App tools are optional: the public copy may not carry them, and the Example App repo may not resolve on a machine.

## Options

1. Import them from the server entry directly - simple, but removal touches core code.
2. Plugin lines on a static list - removal is one line and one folder.

## Decision

Chess and Example App are `TOOL_GROUPS` lines; core never imports them.

As built: `TOOL_GROUPS` in `src/plugins.ts` holds session, experience, handoff, plan, agency, ideas, spawn, chess, workspace, example-app, one line each (`// plugin:<id>`). `features/chess` wraps `@rheingold/chess` in `external.ts`; `features/example-app.ts` mounts the dw_* tools by dynamic import through `Infra.load` and implements `ToolGroup` directly. `HOOK_RULES` follows the same shape (ADR 0004).

## Consequences

- Removing a line removes those tools and nothing else.
- The tool list snapshot in `src/server.test.ts` treats dw_* as optional.

## Over-engineering check

Earned: a second deployment (public copy) without these integrations.
