/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the process guard: shell commands (tool and Cursor shell hook) and code inputs that kill broadly or quit apps are denied.
 * @layer: backend
 * @depends: features/process-guard/logic.ts, kernel/hook-rule.ts, kernel/shell-command.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S9b)
 */
import { SHELL_TOOLS, type HookRule } from "../../kernel/index.ts";
import { checkCode, checkCommand } from "./logic.ts";

const text = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

export function processGuardRule(): HookRule {
  return {
    id: "process-guard",
    description: "no broad kills, app quits, shutdown or launchctl kill in shell or code; kill by PID only",
    onPreTool: (ev) => {
      const command = text(ev.input.command);
      if (command !== undefined && SHELL_TOOLS.has(ev.tool)) return checkCommand(command);
      const code = text(ev.input.code);
      return code !== undefined ? checkCode(code) : { allow: true };
    },
    onShell: (ev) => checkCommand(ev.command)
  };
}
