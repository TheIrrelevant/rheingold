/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/profile-lock.ts in S11b): Shim: the profile lock moved to src/features/profile-lock (pilot S7a). Keeps the old root- and session-based API for hooks/adapters.ts, hooks/pre-checks.ts and the tests with the legacy fixed folder and name until the hooks move (S9/S10).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/profile-lock; session state through features/session/store.ts
 */
import { join } from "node:path";
import * as lock from "../../features/profile-lock/index.ts";
import { createSessionStore } from "../../features/session/index.ts";
import { createPaths, createTempStore } from "../../infra/index.ts";
import type { Verdict } from "../../kernel/types.ts";


/** The locked folder, relative to the workspace root. */
export const PROFILE_DIR = join("VAULT", "1-Profile");

/** Legacy fixed values (equal to the workspace config) until the hook rules take Config in S9. */
export const LEGACY_LOCK: lock.ProfileLock = { dir: PROFILE_DIR, userName: "the user" };

const session = () => createSessionStore(createTempStore());

/** True when text names the profile itself (patterns from the legacy folder). */
export const namesProfile = (text: string): boolean => lock.namesProfile(LEGACY_LOCK, text);

/** True when MCP code may touch the locked folder. */
export const mentionsProfile = (text: string): boolean => lock.mentionsProfile(LEGACY_LOCK, text);

export const profileDeny =(what: string): Verdict => lock.profileDeny(LEGACY_LOCK, what);

export const isProfilePath = (root: string, path: string): boolean => lock.isProfilePath(createPaths(root), LEGACY_LOCK, path);

export const checkProfileTool = (root: string, tool: string, input: Record<string, unknown>, cwd?: string): Verdict =>
  lock.checkProfileTool(createPaths(root), LEGACY_LOCK, tool, input, cwd);

export const onProfilePrompt = (id: string, prompt: string): string | undefined => lock.onProfilePrompt(session(), LEGACY_LOCK, id, prompt);

export const isProfileUnlocked = (id: string): boolean => lock.isProfileUnlocked(session(), id);
