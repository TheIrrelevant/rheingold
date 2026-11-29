/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the vault: Protocol C naming and idea tags on Write / Edit results and shell copies (Cursor shell hook too), and the INDEX.md rebuild after a change.
 * @layer: backend
 * @depends: features/vault/logic/naming.ts, features/vault/logic/index-tree.ts, kernel/hook-rule.ts, kernel/shell-command.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S9b)
 */
import { SHELL_TOOLS, type HookRule } from "../../kernel/index.ts";
import { onVaultChange, type VaultDeps } from "./logic/index-tree.ts";
import { checkVaultCommand, checkVaultWrite } from "./logic/naming.ts";

const text = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

/** `today` gives the index date (YYYY-MM-DD). */
export function vaultRule(deps: VaultDeps, today: () => string): HookRule {
  return {
    id: "vault",
    description: "vault naming (Protocol C), idea tags, and the generated INDEX.md of each main folder",
    onPreTool: (ev) => {
      const command = text(ev.input.command);
      if (command !== undefined && SHELL_TOOLS.has(ev.tool)) return checkVaultCommand(deps.paths, deps.names, command, ev.cwd);
      if (!ev.path || (ev.tool !== "Write" && ev.tool !== "Edit")) return { allow: true };
      const after = ev.after();
      return after === undefined ? { allow: true } : checkVaultWrite(deps.paths, deps.names, ev.path, after);
    },
    onShell: (ev) => checkVaultCommand(deps.paths, deps.names, ev.command, ev.cwd),
    onPostTool: (ev) => {
      if (!/rheingold|persona_select|session_end/.test(ev.tool)) {
        onVaultChange(deps, today, SHELL_TOOLS.has(ev.tool) ? undefined : ev.path, text(ev.input.command), ev.payload.cwd);
      }
      return undefined;
    }
  };
}
