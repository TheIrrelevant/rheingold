/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/session-end.ts in S11b): Shim: the session end protocol and Stop gate moved to src/features/session/logic/end.ts (pilot S7b). Keeps the old session-based API for hooks/adapters.ts and the tests with the legacy fixed user name until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/session over infra/git.ts
 */
import * as session from "../../features/session/index.ts";
import { createFs, createGit, createPaths, createTempStore } from "../../infra/index.ts";

export { isEndRequest, MAX_STOP_BLOCKS } from "../../features/session/index.ts";

const deps = (): session.EndDeps => {
  const fs = createFs();
  return { session: session.createSessionStore(createTempStore()), git: createGit(), paths: createPaths("/"), exists: (path) => fs.exists(path), userName: "the user" };
};

/** A third-party checkout directly under the workspace Tools/ (marked by Tools/TOOLS.md); it is never pushed upstream. */
export const isWorkspaceTool = (repo: string): boolean => session.isWorkspaceTool(deps(), repo);

/** Remembers the git repository of a written file for the end check. Paths outside a repository are ignored. */
export const trackWrite = (id: string, path: string): void => session.trackWrite(deps(), id, path);

/** What is still open in one repository: uncommitted changes, missing upstream, or unpushed commits. */
export const repoProblems = (repo: string): string[] => session.repoProblems(deps(), repo);

export const endProtocol = (id: string): string => session.endProtocol(deps(), id);

/** User asked to end: mark the session and return the protocol. */
export const onEndRequest = (id: string): string => session.onEndRequest(deps(), id);

/** After session_end: mark the session ended when the gate passed. */
export const onSessionEnd = (id: string, response: unknown): void => session.onSessionEnd(deps(), id, response);

/** Stop gate (never in a child session): while the end protocol runs, the agent may not stop until repositories are clean and session_end passed. */
export const onStop = (id: string): string | undefined => session.onStop(deps(), id);
