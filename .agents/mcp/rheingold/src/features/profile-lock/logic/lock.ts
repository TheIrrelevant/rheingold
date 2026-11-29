/*
 * ---metadata---
 * type: app-source
 * @description: Profile lock (Protocol B), tool side: which paths and texts reach the locked folder, the tool check (non-read tools and MCP code), and the per-turn unlock from the user's own prompt through SessionPort. Pure over Paths and SessionPort; the folder and the user's name come in as ProfileLock.
 * @layer: business
 * @depends: kernel/ports.ts, kernel/types.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: profile name patterns derived from ProfileLock.dir (CP2 leak item 4); earlier: create (pilot S7a): moved from hooks/profile-lock.ts; folder and user name injected, session state through SessionPort
 */
import { ALLOW, type Paths, type SessionPort, type Verdict } from "../../../kernel/index.ts";

/** The locked folder (workspace-relative, layout.profile) and the user who may unlock it. */
export interface ProfileLock {
  dir: string;
  userName: string;
}

/** The unlock phrase. Read only from the user prompt, never from agent output. */
const UNLOCK = /\bprofile\s+unlock\b/i;

/** Tools that only read. Every other tool that targets the profile is denied while locked. */
const READ_TOOLS = new Set(["Read", "Grep", "Glob", "LS", "read_file", "grep_search", "file_search", "list_dir", "codebase_search"]);

/** Path fields hosts use for the file a tool acts on. */
const PATH_KEYS = ["file_path", "path", "notebook_path", "target_file", "target_notebook", "target_directory"];

export function profileDeny(lock: ProfileLock, what: string): Verdict {
  const hint = `${lock.dir} is locked (Protocol B). Ask ${lock.userName}; the lock opens only when ${lock.userName} writes "profile unlock" in their own message.`;
  return { allow: false, reason: `Profile lock: ${what}. ${hint}` };
}

/** True when an absolute or root-relative path lies in the locked folder. Case-insensitive, like the macOS file system. */
export function isProfilePath(paths: Paths, lock: ProfileLock, path: string): boolean {
  const full = (paths.isAbsolute(path) ? paths.resolve(path) : paths.resolve(paths.root, path)).toLowerCase();
  const dir = paths.resolve(paths.root, lock.dir).toLowerCase();
  return full === dir || full.startsWith(`${dir}/`);
}

const esc = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const flatten = (text: string): string => text.replace(/\\ /g, " ").replace(/["']/g, "");

/** Patterns derived from the locked folder: its parent folder, the first word of its name, a numbered prefix ("1-"). */
function patterns(lock: ProfileLock) {
  const parts = lock.dir.split("/").filter(Boolean);
  const name = parts.at(-1) ?? lock.dir;
  const parent = parts.slice(0, -1).join("/");
  const word = name.split(/\s+/)[0];
  const numbered = /^\d+-/.exec(name)?.[0];
  const p = parent ? esc(parent) : undefined;
  return {
    /** The folder's first word, ended by a space, a glob or the end (catches escaped spaces and globs). */
    word: new RegExp(`${esc(word)}(\\s|\\*|\\?|\\[|$)`, "i"),
    /** The parent followed by a glob or the folder's first character. */
    parentGlob: p ? new RegExp(`${p}\\/?(\\*|\\?|\\[|${esc(name[0])})`, "i") : undefined,
    /** A numbered prefix followed by a glob, such as 1-*. */
    numbered: numbered ? new RegExp(`(^|[\\s/])${esc(numbered)}[*?[]`) : undefined,
    /** The parent as a whole target. */
    parentWhole: p ? new RegExp(`(^|[\\s/])${p}\\/?(\\s|$)`, "i") : undefined
  };
}

/** True when text names the profile itself: its folder name, escaped spaces, or globs on its parent or numbered prefix. */
export function namesProfile(lock: ProfileLock, text: string): boolean {
  const flat = flatten(text);
  const re = patterns(lock);
  return re.word.test(flat) || Boolean(re.parentGlob?.test(flat)) || Boolean(re.numbered?.test(flat));
}

/** True when MCP code may touch the locked folder; its whole parent as a target (rm -rf of the knowledge folder) counts too. */
export function mentionsProfile(lock: ProfileLock, text: string): boolean {
  return namesProfile(lock, text) || Boolean(patterns(lock).parentWhole?.test(flatten(text)));
}

/** Tool check: any non-read tool that targets the profile, and any MCP code that names it. */
export function checkProfileTool(paths: Paths, lock: ProfileLock, tool: string, input: Record<string, unknown>, cwd?: string): Verdict {
  const code = input.code;
  if (typeof code === "string" && mentionsProfile(lock, code)) {
    return profileDeny(lock, `${tool} runs code that names the profile`);
  }
  if (READ_TOOLS.has(tool)) {
    return ALLOW;
  }
  for (const key of PATH_KEYS) {
    const raw = input[key];
    if (typeof raw === "string" && isProfilePath(paths, lock, paths.isAbsolute(raw) ? raw : paths.resolve(cwd ?? paths.root, raw))) {
      return profileDeny(lock, `${tool} on ${raw}`);
    }
  }
  return ALLOW;
}

/** User prompt: open the lock for this turn when the user says so; close it on every other prompt. Children never unlock. */
export function onProfilePrompt(session: SessionPort, lock: ProfileLock, id: string, prompt: string): string | undefined {
  const state = session.read(id);
  const unlocked = !state.child && UNLOCK.test(prompt);
  if (unlocked !== Boolean(state.profileUnlocked)) {
    session.patch(id, "profile-lock", "profileUnlocked", unlocked);
  }
  return unlocked
    ? `Profile lock is open for this turn only (${lock.userName} wrote "profile unlock"). Change only what ${lock.userName} asked for in ${lock.dir}.`
    : undefined;
}

export function isProfileUnlocked(session: SessionPort, id: string): boolean {
  return session.read(id).profileUnlocked === true;
}
