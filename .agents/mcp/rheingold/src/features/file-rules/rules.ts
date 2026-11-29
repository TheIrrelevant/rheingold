/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the file rules: metadata-first reads, and the metadata header and blocked characters on Write / Edit results. Shell commands are not file checks.
 * @layer: backend
 * @depends: features/file-rules/logic.ts, kernel/hook-rule.ts, kernel/shell-command.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S9b)
 */
import { SHELL_TOOLS, type HookRule } from "../../kernel/index.ts";
import { checkRead, checkWrite, type FileRulesDeps } from "./logic.ts";

export function fileRulesRule(deps: FileRulesDeps): HookRule {
  const root = deps.paths.root;
  return {
    id: "file-rules",
    description: "metadata header on every file, no blocked characters, metadata-first reading",
    onPreTool: (ev) => {
      if (typeof ev.input.command === "string" && SHELL_TOOLS.has(ev.tool)) return { allow: true };
      if (!ev.path) return { allow: true };
      if (ev.tool === "Read") return checkRead(deps, root, ev.path, ev.session);
      if (ev.tool !== "Write" && ev.tool !== "Edit") return { allow: true };
      const after = ev.after();
      return after === undefined ? { allow: true } : checkWrite(deps, root, ev.path, after);
    }
  };
}
