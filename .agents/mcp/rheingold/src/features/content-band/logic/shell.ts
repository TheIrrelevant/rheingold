/*
 * ---metadata---
 * type: app-source
 * @description: Content band, shell side: a command that names a monthly content file may only read it (sed -i and find -delete / -exec count as writes); redirects into one are denied. Pure; the file name pattern comes in (kernel contentNamePattern of the layout).
 * @layer: business
 * @depends: kernel/shell-words.ts, kernel/shell-command.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a): moved from hooks/band-shell.ts; name pattern injected
 */
import { ALLOW, baseName, commandIndex, shellSegments, type Verdict } from "../../../kernel/index.ts";

/** Commands that only read what they are given. */
const READS = new Set([
  "cat", "head", "tail", "less", "more", "ls", "wc", "grep", "rg", "find", "stat", "file", "du", "diff",
  "md5", "shasum", "echo", "printf", "pwd", "cd", "test", "[", "true", "jq", "sort", "uniq", "cut", "tr",
  "basename", "dirname", "sed", "awk", "open"
]);

/** Shell keywords that wrap a command (`do cat x`): the real command is the word after them. */
const WRAP = new Set(["do", "then", "else", "elif", "if", "while", "until", "!", "{"]);

function deny(what: string): Verdict {
  return {
    allow: false,
    reason: `Content band: ${what}; write monthly content files with Edit or Write so the band check runs. Rules: docs/PLAN-vault-agency.md section 5.`
  };
}

/** Shell check for monthly content files: reads pass, every write is denied. */
export function checkBandCommand(contentName: RegExp, command: string): Verdict {
  if (!contentName.test(command)) {
    return ALLOW;
  }
  for (const seg of shellSegments(command)) {
    const target = seg.redirects.find((path) => contentName.test(path));
    if (target) {
      return deny(`a shell redirect writes to ${target}`);
    }
    const words = seg.words;
    let at = commandIndex(words);
    while (at >= 0 && at < words.length && WRAP.has(words[at])) at += 1;
    if (at < 0 || at >= words.length) continue;
    const name = baseName(words[at]);
    const args = words.slice(at + 1);
    const named = args.some((arg) => contentName.test(arg));
    if (!named) continue;
    if (!READS.has(name)) {
      return deny(`"${name}" on a content file`);
    }
    if ((name === "sed" && args.some((arg) => /^-[a-zA-Z]*i/.test(arg) || arg === "--in-place")) || (name === "find" && args.some((arg) => arg === "-delete" || arg.startsWith("-exec")))) {
      return deny(`"${name}" edits or deletes in place`);
    }
  }
  return ALLOW;
}
