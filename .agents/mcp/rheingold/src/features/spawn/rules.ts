/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the spawn budget: an Agent / Task start is denied over the weekly budget or without readable usage, otherwise remembered (last pre-tool rule); SubagentStop writes the spawn log row.
 * @layer: backend
 * @depends: features/spawn/logic/watch.ts, kernel/hook-rule.ts, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S9b)
 */
import type { Clock, HookRule } from "../../kernel/index.ts";
import { AGENT_TOOLS, onAgentSpawn, onSubagentStop, type WatchDeps } from "./logic/watch.ts";

export function spawnBudgetRule(deps: WatchDeps, clock: Clock): HookRule {
  return {
    id: "spawn-budget",
    description: "sub-agents denied at 90% weekly or unreadable usage; every run logged",
    onPreTool: (ev) => (AGENT_TOOLS.has(ev.tool) ? onAgentSpawn(deps, ev.session, ev.input, clock.now().getTime()) : { allow: true }),
    onSubagentStop: (ev) => {
      const at = clock.now();
      onSubagentStop(deps, ev.session, ev.agentType, ev.transcript, at.getTime(), at);
    }
  };
}
