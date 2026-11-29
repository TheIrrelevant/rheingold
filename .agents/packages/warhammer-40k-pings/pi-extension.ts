/*
 * ---metadata---
 * type: app-source
 * @description: Global Pi extension for Warhammer 40k Pings (copied by install.sh to ~/.pi/agent/extensions/): forwards Pi lifecycle events to `hook.ts pings pi` with Claude event names. Observes only, never blocks.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { spawn } from "node:child_process";

const NODE = "__NODE__";
const HOOK = "__HOOK__";

// Pi event -> the Claude event name hook.ts pings understands.
const EVENTS: Record<string, string> = {
  session_start: "SessionStart",
  before_agent_start: "UserPromptSubmit",
  agent_settled: "Stop",
  session_shutdown: "SessionEnd"
};

function ping(event: string): void {
  try {
    const child = spawn(NODE, ["--experimental-strip-types", HOOK, "pings", "pi"], { stdio: ["pipe", "ignore", "ignore"], detached: true });
    child.on("error", () => undefined);
    child.stdin.end(JSON.stringify({ hook_event_name: event }));
    child.unref();
  } catch {
    // A sound must never break the agent.
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function warhammerPings(pi: any): void {
  for (const [piEvent, event] of Object.entries(EVENTS)) {
    pi.on(piEvent, async () => {
      ping(event);
    });
  }
}
