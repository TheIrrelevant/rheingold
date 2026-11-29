/*
 * ---metadata---
 * type: app-source
 * @description: Session end protocol: the "session end" / "/end" request, repositories written in the session, what is still open per repository, the protocol text, session_end bookkeeping and the Stop gate (at most MAX_STOP_BLOCKS blocks, never in a child). Pure over SessionPort, Git, Paths and a file check.
 * @layer: business
 * @depends: kernel/ports.ts, features/session/logic/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b): moved from hooks/session-end.ts; git through the Git port
 */
import type { EndDeps } from "./ports.ts";

/** Stop is blocked at most this many times, so a failing step can never trap the agent in a loop. */
export const MAX_STOP_BLOCKS = 3;

// The phrase "session end" anywhere in the message, unless it names the protocol or its hook ("session end protokol").
const END_REQUEST = /\bsession\s+end\b(?!\s*(proto[ck]ol|hook))/i;

/** True when the user writes "session end" (or "/end"). */
export function isEndRequest(prompt: string): boolean {
  const text = prompt.trim();
  return text === "/end" || END_REQUEST.test(text);
}

const git = (deps: EndDeps, cwd: string, args: string[]): string | undefined => deps.git.run(cwd, args)?.trim();

/** A third-party checkout directly under the workspace Tools/ (marked by Tools/TOOLS.md); it is never pushed upstream. */
export function isWorkspaceTool(deps: Pick<EndDeps, "paths" | "exists">, repo: string): boolean {
  const parent = deps.paths.dirname(repo);
  return deps.paths.basename(parent) === "Tools" && deps.exists(deps.paths.join(parent, "TOOLS.md"));
}

/** Remembers the git repository of a written file for the end check. Paths outside a repository are ignored. */
export function trackWrite(deps: EndDeps, id: string, path: string): void {
  const repo = git(deps, deps.paths.dirname(path), ["rev-parse", "--show-toplevel"]);
  if (!repo || isWorkspaceTool(deps, repo)) {
    return;
  }
  const touched = deps.session.read(id).touched ?? [];
  if (!touched.includes(repo)) {
    deps.session.patch(id, "session", "touched", [...touched, repo]);
  }
}

/** What is still open in one repository: uncommitted changes, missing upstream, or unpushed commits. */
export function repoProblems(deps: EndDeps, repo: string): string[] {
  const problems: string[] = [];
  if (git(deps, repo, ["status", "--porcelain"])) {
    problems.push(`${repo}: uncommitted changes`);
  }
  const upstream = git(deps, repo, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  if (!upstream) {
    problems.push(`${repo}: no upstream branch; push with -u`);
  } else if ((git(deps, repo, ["rev-list", "--count", `${upstream}..HEAD`]) ?? "0") !== "0") {
    problems.push(`${repo}: commits not pushed to ${upstream}`);
  }
  return problems;
}

export function endProtocol(deps: EndDeps, id: string): string {
  const touched = (deps.session.read(id).touched ?? []).filter((repo) => !isWorkspaceTool(deps, repo));
  return [
    `RHEINGOLD SESSION END PROTOCOL. The user is closing the session ${id}. Do these steps in order:`,
    `1. Commit and push the work of this session. Update CHANGELOG.md where the repository has one. Repositories written this session: ${touched.length ? touched.join(", ") : "none recorded"}.`,
    `2. Update plan.md where this session changed it: tick finished items and move them to Done with the date, add or move items ${deps.userName} ordered; then call plan_calendar_sync. Skip when nothing in the plan changed.`,
    "3. Record what this session taught with experience_add (one Do or Do Not lesson per call, per project).",
    `4. If a plan item is left mid-way, call handoff_write with session "${id}": the plan item it serves, the task as the user gave it, done items (with commits), what is half done, the next concrete step, how to run it, and warnings. Short-term only; long-term work stays in plan.md. A session with an empty context must be able to continue from it alone.`,
    "5. Call session_end with remaining set to true when step 4 applied, false otherwise.",
    "6. Report to the user, in their language: commits pushed, plan.md changes, lessons recorded, and the handoff note if any."
  ].join("\n");
}

/** User asked to end: mark the session and return the protocol. */
export function onEndRequest(deps: EndDeps, id: string): string {
  deps.session.patch(id, "session", "ending", true);
  deps.session.patch(id, "session", "stopBlocks", 0);
  return endProtocol(deps, id);
}

/** After session_end: mark the session ended when the gate passed. */
export function onSessionEnd(deps: Pick<EndDeps, "session">, id: string, response: unknown): void {
  if (/\\?"ok\\?"\s*:\s*true/.test(typeof response === "string" ? response : JSON.stringify(response ?? ""))) {
    deps.session.patch(id, "session", "ended", true);
  }
}

/** Stop gate (never in a child session): while the end protocol runs, the agent may not stop until repositories are clean and session_end passed. */
export function onStop(deps: EndDeps, id: string): string | undefined {
  const state = deps.session.read(id);
  if (state.child || !state.ending || (state.stopBlocks ?? 0) >= MAX_STOP_BLOCKS) {
    return undefined;
  }
  const open = (state.touched ?? []).filter((repo) => !isWorkspaceTool(deps, repo)).flatMap((repo) => repoProblems(deps, repo));
  if (!state.ended) {
    open.push("session_end has not passed yet");
  }
  if (open.length === 0) {
    return undefined;
  }
  deps.session.patch(id, "session", "stopBlocks", (state.stopBlocks ?? 0) + 1);
  return `Session end protocol is not finished:\n${open.map((item) => `- ${item}`).join("\n")}\nFinish these steps. If one cannot be done (for example a push is rejected), tell the user why.`;
}
