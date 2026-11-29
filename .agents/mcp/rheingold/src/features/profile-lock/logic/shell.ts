/*
 * ---metadata---
 * type: app-source
 * @description: Profile lock (Protocol B), shell side: a command whose own arguments or redirect targets reach the locked folder may only read it (find -delete / -exec, sed -i and pdftotext output count as writes); destructive commands on a folder that holds it and values that may carry a profile path are denied too. Pure over Paths.
 * @layer: business
 * @depends: kernel/shell-words.ts, kernel/shell-command.ts, features/profile-lock/logic/lock.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: namesProfile takes the lock (CP2 leak item 4); earlier: create (pilot S7a): moved from hooks/profile-shell.ts; home, folder and path operations through Paths and ProfileLock
 */
import { ALLOW, baseName, commandIndex, shellSegments, type Paths, type Verdict } from "../../../kernel/index.ts";
import { namesProfile, profileDeny, type ProfileLock } from "./lock.ts";

/** Shell commands that only read. Any other command that reaches the profile is treated as a write. */
const READ_COMMANDS = new Set([
  "cat", "head", "tail", "less", "more", "ls", "wc", "grep", "rg", "find", "stat", "file", "du", "diff",
  "md5", "shasum", "echo", "printf", "pwd", "cd", "pushd", "popd", "test", "[", "true",
  "jq", "sort", "uniq", "cut", "tr", "basename", "dirname", "sed", "awk",
  "pdfinfo", "pdftotext", "open"
]);

/** Commands that destroy a whole folder they are given, so a folder above the profile counts too. */
const DESTRUCTIVE = new Set(["rm", "rmdir", "unlink", "mv", "chmod", "chown", "chflags", "trash", "srm", "shred"]);

/** Commands whose last argument is a destination that may overwrite or prune what is inside it. */
const COPY_INTO = new Set(["cp", "rsync", "ditto"]);

/** Shell keywords that wrap a command (`do rm x`): the real command is the word after them. */
const WRAP_KEYWORDS = new Set(["do", "then", "else", "elif", "if", "while", "until", "done", "fi", "esac", "!", "{", "}"]);

/** Segments that are loop or case headers (`for f in *`): their words are names and values, not commands. */
const HEADER_KEYWORDS = new Set(["for", "case", "select"]);

const ASSIGN_COMMANDS = new Set(["export", "local", "declare", "readonly", "typeset"]);

export type Where = "inside" | "above" | "none";

function globPart(part: string): RegExp | string {
  if (!/[*?[]/.test(part)) return part;
  const body = part.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".").replace(/\[!/g, "[^");
  return new RegExp(`^${body}$`);
}

/** Where a path or glob word points: into the profile, at a folder that holds it, or elsewhere. Case-insensitive. */
export function locate(paths: Paths, lock: ProfileLock, cwd: string, word: string): Where {
  const expanded = word.replace(/^~(?=\/|$)/, paths.home).replace(/^\$\{?HOME\}?(?=\/|$)/, paths.home);
  if (expanded === "" || expanded.includes("$")) return "none";
  const parts = (paths.isAbsolute(expanded) ? paths.resolve(expanded) : paths.resolve(cwd, expanded)).toLowerCase().split("/").filter(Boolean);
  const profile = paths.resolve(paths.root, lock.dir).toLowerCase().split("/").filter(Boolean);
  for (let i = 0; i < Math.min(parts.length, profile.length); i += 1) {
    if (parts[i] === "**") return "inside";
    const want = globPart(parts[i]);
    if (typeof want === "string" ? want !== profile[i] : !want.test(profile[i])) return "none";
  }
  return parts.length >= profile.length ? "inside" : "above";
}

/** pdftotext writes `<input>.txt` next to the input, or to its last file argument; "-" is stdout. */
function pdftotextWrites(paths: Paths, lock: ProfileLock, cwd: string, args: string[]): boolean {
  const files = args.filter((arg) => arg === "-" || !arg.startsWith("-"));
  const last = files[files.length - 1];
  if (last === undefined || last === "-") return false;
  if (files.length >= 2 && !/\.pdf$/i.test(last)) return locate(paths, lock, cwd, last) === "inside" || namesProfile(lock, last);
  return locate(paths, lock, cwd, last) === "inside";
}

/** Shell check: a command whose own arguments or redirect targets reach the profile may only read it. */
export function checkProfileCommand(paths: Paths, lock: ProfileLock, command: string, cwd: string = paths.root): Verdict {
  const deny = (what: string) => profileDeny(lock, what);
  const where1 = (dir: string, word: string) => locate(paths, lock, dir, word);
  let dir = cwd;
  let tainted = false; // a variable or pipe may now carry a profile path
  for (const seg of shellSegments(command)) {
    for (const target of seg.redirects) {
      if (target !== "/dev/null" && (where1(dir, target) === "inside" || namesProfile(lock, target))) {
        return deny(`a shell redirect writes to ${target}`);
      }
    }
    const words = seg.words;
    let at = commandIndex(words);
    while (at >= 0 && at < words.length && WRAP_KEYWORDS.has(words[at])) at += 1;
    const lead = at < 0 ? words : words.slice(0, at);
    if (lead.some((word) => word.includes("=") && namesProfile(lock, word))) tainted = true;
    if (at < 0 || at >= words.length) continue;

    const name = baseName(words[at]);
    const args = words.slice(at + 1);
    const where = args.map((arg) => (arg.startsWith("-") ? "none" : where1(dir, arg)));
    const named = where.includes("inside") || args.some((arg) => namesProfile(lock, arg));
    if (HEADER_KEYWORDS.has(name) || ASSIGN_COMMANDS.has(name)) {
      tainted ||= named;
      continue;
    }
    if (name === "cd" || name === "pushd") {
      dir = args[0] === undefined ? paths.home : paths.resolve(dir, args[0].replace(/^~(?=\/|$)/, paths.home));
      continue;
    }
    const inside = named || where1(dir, ".") === "inside";
    if (READ_COMMANDS.has(name)) {
      const destroys = args.some((arg) => arg === "-delete" || arg.startsWith("-exec") || arg.startsWith("-ok"));
      if (name === "find" && destroys && (inside || where.includes("above"))) {
        return deny("find with -delete or -exec on the profile");
      }
      if (inside && name === "sed" && args.some((arg) => /^-[a-zA-Z]*i/.test(arg) || arg === "--in-place")) {
        return deny("sed -i edits files in place");
      }
      if (name === "pdftotext" && pdftotextWrites(paths, lock, dir, args)) {
        return deny("pdftotext writes its text file into the profile");
      }
      tainted ||= inside;
      continue;
    }
    if (inside) {
      return deny(`"${name}" on the profile`);
    }
    if (DESTRUCTIVE.has(name) && where.includes("above")) {
      return deny(`"${name}" on a folder that holds the profile`);
    }
    if (COPY_INTO.has(name) && where.length > 1 && where[where.length - 1] === "above") {
      return deny(`"${name}" into a folder that holds the profile`);
    }
    const viaXargs = words.slice(0, at).some((word) => baseName(word) === "xargs");
    if (tainted && (viaXargs || args.some((arg) => arg.includes("$")))) {
      return deny(`"${name}" with a value that may point into the profile`);
    }
  }
  return ALLOW;
}
