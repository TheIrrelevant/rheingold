/*
 * ---metadata---
 * type: app-source
 * @description: Process guard: blocks broad kills and app quits in shell commands (pkill, killall, kill -1/0, pgrep-fed kill, osascript quit, shutdown, launchctl kill) and in code that MCP tools execute. Pure.
 * @layer: business
 * @depends: kernel/shell-command.ts, kernel/types.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a): moved from hooks/process-guard.ts
 */
import { ALLOW, baseName, commandIndex, type Verdict } from "../../kernel/index.ts";

const HINT =
  "Kill only processes you started, by PID: keep $! from the launch, or list candidates with pgrep -fl, check them, then kill <pid>. " +
  "If a broad kill is really needed, ask the user to run it with the ! prefix.";

/** Splits a command line into simple command segments on ; & | && || newlines and subshell brackets. */
export function segments(command: string): string[][] {
  return command
    .split(/\|\||&&|[;&|\n]|\$\(|`|\(|\)/)
    .map((part) => part.trim().split(/\s+/).filter(Boolean).map((word) => word.replace(/^["']|["']$/g, "")))
    .filter((words) => words.length > 0);
}

/** Targets of a kill call: everything after the signal option and an optional `--`. */
export function killTargets(args: string[]): string[] {
  let i = 0;
  if (args[i] === "-s" || args[i] === "-n") {
    i += 2;
  } else if (args[i] === "-l" || args[i] === "-L") {
    return [];
  } else if (args[i]?.startsWith("-") && args[i] !== "--") {
    i += 1;
  }
  if (args[i] === "--") {
    i += 1;
  }
  return args.slice(i);
}

function deny(what: string): Verdict {
  return { allow: false, reason: `Blocked: ${what}. Broad kills hit unrelated apps (Safari, Cursor, Finder). ${HINT}` };
}

// pgrep output piped or substituted straight into kill: `pgrep x | xargs kill`, `kill $(pgrep x)`.
const PGREP_FED = [/\bpgrep\b[^;&\n]*\|\s*(?:sudo\s+)?xargs\b[^;&\n|]*\bkill\b/, /\bkill\b[^;&\n|]*(?:\$\(|`)\s*pgrep\b/];

// Quoted text is data (commit messages, echo); `sh -c '...'` bodies are checked on their own.
const QUOTED = /'[^']*'|"(?:[^"\\]|\\.)*"/g;
const SHELL_C = /\b(?:ba|z)?sh\s+-c\s+('[^']*'|"(?:[^"\\]|\\.)*")/g;

// AppleScript that quits apps, closes windows, or ends the login session. Matched on raw segments whose
// command word is osascript, so the words inside another command's quoted text do not trigger it.
const APPLESCRIPT_QUIT = /^(?:sudo\s+)?(?:\S*\/)?osascript\b[\s\S]*\b(?:quit|log ?out|shut ?down|restart|close (?:every|all) windows?)\b/i;

function quitsApps(command: string): boolean {
  return command.split(/\n|;|&&|\|\|/).some((part) => APPLESCRIPT_QUIT.test(part.trim()));
}

// Kill calls inside code run by MCP tools (Blender Python, node snippets).
const CODE_KILL = /\b(?:pkill|killall)\b|\bkill\s+-\S*\s*-1\b|\bkill\s+(?:-\S+\s+)?0\b|os\.killpg|os\.kill\(\s*-|process\.kill\(\s*-|\bquit app\b/;

/** Guard for code strings that MCP tools execute (for example `code` on execute_blender_code). */
export function checkCode(code: string): Verdict {
  return CODE_KILL.test(code) ? deny("code that kills or quits processes it did not start") : ALLOW;
}

/** Process guard for one shell command. Allows everything except broad or pattern-based kills and app quits. */
export function checkCommand(command: string): Verdict {
  if (quitsApps(command)) {
    return deny("osascript that quits apps, closes windows, or ends the session");
  }
  for (const match of command.matchAll(SHELL_C)) {
    const inner = checkCommand(match[1].slice(1, -1));
    if (!inner.allow) {
      return inner;
    }
  }
  const bare = command.replace(QUOTED, "Q");
  if (PGREP_FED.some((pattern) => pattern.test(bare))) {
    return deny("kill fed by pgrep kills whatever the pattern happens to match");
  }
  for (const words of segments(bare)) {
    const at = commandIndex(words);
    if (at < 0) {
      continue;
    }
    const name = baseName(words[at]);
    if (name === "pkill") {
      return deny(`pkill matches by name or pattern ("${words.slice(at + 1).join(" ")}")`);
    }
    if (name === "killall") {
      return deny("killall stops every process with that name");
    }
    if (name === "shutdown" || name === "reboot" || name === "halt") {
      return deny(`${name} ends the whole machine session`);
    }
    if (name === "launchctl" && /^(?:kill|bootout|remove|reboot|stop)$/.test(words[at + 1] ?? "")) {
      return deny(`launchctl ${words[at + 1]} stops services and apps it did not start`);
    }
    if (name !== "kill") {
      continue;
    }
    const targets = killTargets(words.slice(at + 1));
    const broad = targets.find((target) => target === "0" || /^-\d+$/.test(target));
    if (broad !== undefined) {
      return deny(`kill ${broad} signals a whole process group or every process you own`);
    }
  }
  return ALLOW;
}
