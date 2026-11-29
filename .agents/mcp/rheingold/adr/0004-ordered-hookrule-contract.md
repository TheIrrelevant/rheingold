---
type: adr
description: Hook rules implement an ordered HookRule contract with optional per-event handlers; list order is execution order; first deny / first stop text wins; replaces the handle() switch.
status: accepted (the user 2026-11-29)
date: 2026-11-29
approved-by:
owner: example-architect
---

# 0004. Ordered HookRule contract

## Context

All hook rules ran from one `handle()` switch: adding or removing a rule meant editing the switch, and the order was implicit in code.

## Options

1. Keep the switch - no change, but no one-line plugin removal and no per-rule isolation.
2. An ordered list of rule objects with optional handlers per event - one line per rule; order explicit; needs an equivalence check against the switch.

## Decision

A `HookRule` (`src/kernel/hook-rule.ts`) has an `id`, a `description` and optional handlers per event; `HOOK_RULES` in `src/plugins.ts` is the execution order; first deny and first stop text win; prompt texts join in list order. The engine `src/hosts/engine.ts` (`runHook`) replaces `handle()`. The one execution-order change against `handle()` (the profile-lock unlock running after the modes and session text) is verified by equivalence.

As built: handlers take only the event (no ctx parameter); each rule factory closes over its ports. Handlers are `onSessionStart`, `onPrompt`, `onPreTool`, `onShell`, `onAllowed`, `onPostTool`, `onStop`, `onSubagentStop`. Order: session-gate, modes, session-flow, process-guard, file-rules, vault, profile-lock, advisor-budget, content-band, spawn-budget, config-warning (the draft table had profile-lock fourth). `PromptEvent.prompt` is the user's own text; `ToolEvent.after()` is lazy, Write / Edit only. The equivalence suite passed before `handle()` was removed.

## Consequences

- A rule is added or removed by one line in `HOOK_RULES`.
- `session_begin` lists the rules from `HOOK_RULES` (`hookRules`).
- Order is a contract: a change needs a new decision and a test.

## Over-engineering check

Earned: 11 rules on one switch, and per-rule fail-open (ADR 0005) needs rule boundaries.
