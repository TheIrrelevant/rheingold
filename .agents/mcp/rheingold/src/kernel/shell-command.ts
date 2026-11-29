/*
 * ---metadata---
 * type: app-source
 * @description: Shell command helpers shared by the process guard, profile lock, vault and content band rules: the host tools that run a shell command, the command word of a segment (skipping env assignments and wrappers like sudo or xargs), and a POSIX basename. Pure.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a): moved from hooks/process-guard.ts, node:path basename replaced by a pure one
 */

/** Host tool names that run a shell command from `tool_input.command`. Claude Monitor runs one too. */
export const SHELL_TOOLS = new Set(["Bash", "Monitor", "Shell", "run_terminal_cmd"]);

// Words that may precede the real command in a segment.
const PREFIXES = new Set(["sudo", "command", "exec", "nohup", "time", "env", "xargs", "timeout", "builtin"]);

/** Last path part as POSIX basename returns it: trailing slashes ignored, "/" -> "". */
export function baseName(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  return trimmed.slice(trimmed.lastIndexOf("/") + 1);
}

/** The command word of a segment, skipping env assignments and wrappers like sudo or xargs. */
export function commandIndex(words: string[]): number {
  let i = 0;
  while (i < words.length) {
    const word = words[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(word) || PREFIXES.has(baseName(word))) {
      i += 1;
    } else if (word.startsWith("-") && i > 0 && PREFIXES.has(baseName(words[i - 1]))) {
      i += 1;
    } else {
      return i;
    }
  }
  return -1;
}
