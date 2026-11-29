/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the profile lock (Protocol B): the per-turn unlock on a prompt, and the lock on tools and shell commands (Cursor shell hook too) unless this turn is unlocked.
 * @layer: backend
 * @depends: features/profile-lock/logic/lock.ts, features/profile-lock/logic/shell.ts, kernel/hook-rule.ts, kernel/shell-command.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S9b, profileVerdict moved from hooks/pre-checks.ts)
 */
import { SHELL_TOOLS, type HookRule, type Paths, type Payload, type SessionPort, type Verdict } from "../../kernel/index.ts";
import { checkProfileTool, isProfileUnlocked, onProfilePrompt, type ProfileLock } from "./logic/lock.ts";
import { checkProfileCommand } from "./logic/shell.ts";

export interface ProfileRuleDeps {
  paths: Paths;
  lock: ProfileLock;
  session: SessionPort;
}

/** Profile lock for one tool or shell payload; open only in a turn where the user wrote "profile unlock". */
export function profileVerdict(deps: ProfileRuleDeps, session: string, payload: Payload): Verdict {
  if (isProfileUnlocked(deps.session, session)) return { allow: true };
  const input = payload.tool_input ?? {};
  const command = (typeof input.command === "string" ? input.command : undefined) ?? payload.command;
  if (command !== undefined && (SHELL_TOOLS.has(payload.tool_name ?? "") || payload.tool_name === undefined)) {
    return checkProfileCommand(deps.paths, deps.lock, command, payload.cwd ?? deps.paths.root);
  }
  return checkProfileTool(deps.paths, deps.lock, payload.tool_name ?? "", input, payload.cwd);
}

export function profileLockRule(deps: ProfileRuleDeps): HookRule {
  return {
    id: "profile-lock",
    description: "nothing under the profile folder is written, moved or deleted unless the user's own prompt says profile unlock",
    onPrompt: (ev) => onProfilePrompt(deps.session, deps.lock, ev.session, ev.prompt),
    onPreTool: (ev) => profileVerdict(deps, ev.session, ev.payload),
    onShell: (ev) => profileVerdict(deps, ev.session, ev.payload)
  };
}
