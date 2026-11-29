/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the arch feature (ADR 0013): the per-turn architecture approval on a prompt and the `status: approved` guard on Write / Edit results, the declared-package guard on a Write that creates package.json, the design gate on source writes in a GITHUB/ repo without commits, and arch-check notes on the next prompt for .ts writes in Profile B or C packages.
 * @layer: backend
 * @depends: features/arch/logic.ts, kernel/hook-rule.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Profile C packages too (close-out C1); earlier: arch-check notes on the next prompt (12d-4); earlier: new-repo design gate (12d-3); earlier: new package.json needs a declaring AGENTS.md (12d-2); earlier: create (12d-1)
 */
import type { EditSnapshot, HookRule, Paths, SessionPort } from "../../kernel/index.ts";
import { checkApproval, checkNewPackage, checkNewRepo, onArchPrompt, recordTouch, touchedNotes, type ArchChecker, type ArchTree } from "./logic.ts";

export interface ArchRuleDeps {
  session: SessionPort;
  snapshot: EditSnapshot;
  paths: Paths;
  tree: ArchTree;
  checker: ArchChecker;
  userName: string;
}

export function archRule(deps: ArchRuleDeps): HookRule {
  return {
    id: "arch",
    description: "status: approved only in a turn where the user wrote approve architecture; a new package.json needs a declaring AGENTS.md; a repo without commits needs an approved ARCHITECTURE.md before source; arch-check findings of written .ts files on the next prompt",
    onPrompt: (ev) => {
      const approval = onArchPrompt(deps.session, deps.userName, ev.session, ev.prompt);
      const notes = touchedNotes(deps.session, deps.paths, deps.tree, deps.checker, ev.session);
      return [approval, notes].filter(Boolean).join("\n\n") || undefined;
    },
    onPreTool: (ev) => {
      if (!ev.path || (ev.tool !== "Write" && ev.tool !== "Edit")) return { allow: true };
      if (ev.tool === "Write") {
        const pkg = checkNewPackage(deps.paths, deps.tree, deps.userName, ev.path);
        if (!pkg.allow) return pkg;
      }
      const repo = checkNewRepo(deps.paths, deps.tree, deps.userName, ev.path);
      if (!repo.allow) return repo;
      recordTouch(deps.session, deps.paths, deps.tree, ev.session, ev.path);
      const after = ev.after();
      if (after === undefined) return { allow: true };
      return checkApproval(deps.session, deps.userName, ev.session, ev.path, deps.snapshot.before(ev.path) ?? "", after);
    }
  };
}
