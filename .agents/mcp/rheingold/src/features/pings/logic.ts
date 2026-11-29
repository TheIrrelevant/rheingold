/*
 * ---metadata---
 * type: app-source
 * @description: Warhammer 40k Pings: the sound category for a host event (silent in spawned children and for hook events another host binding plays), the observe-only reply per host, and the player script path. Pure; playing goes through the Pinger port.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b): moved from hooks/pings.ts; the child flag (Config.flags.child) handed in
 */
import type { Paths } from "../../kernel/index.ts";

export type PingHost = "claude" | "codex" | "cursor" | "pi";

// Claude, Codex and Pi (the Pi extension sends Claude names) share one event vocabulary; Cursor uses camelCase.
const CATEGORY: Record<string, string> = {
  SessionStart: "session.start",
  UserPromptSubmit: "task.acknowledge",
  Stop: "task.complete",
  PermissionRequest: "input.required",
  PreCompact: "resource.limit",
  SessionEnd: "session.end",
  sessionStart: "session.start",
  beforeSubmitPrompt: "task.acknowledge",
  stop: "task.complete",
  preCompact: "resource.limit",
  sessionEnd: "session.end"
};

/** Sound category for one event, or undefined when nothing should play. */
export function pingCategory(host: PingHost, payload: Record<string, unknown>, child: boolean): string | undefined {
  // Spawned children (spawn_agent) and headless runs stay silent; only the parent session speaks.
  if (child) {
    return undefined;
  }
  // Cursor and Codex also run Claude-format hooks; their own binding plays, so the claude path skips them.
  if (host === "claude" && (payload.cursor_version !== undefined || payload.turn_id !== undefined)) {
    return undefined;
  }
  const event = String(payload.hook_event_name ?? "");
  if (event === "Notification") {
    return payload.notification_type === "permission_prompt" ? "input.required" : undefined;
  }
  return CATEGORY[event];
}

/** The stdout each host expects from a hook that only observes. */
export function pingReply(host: PingHost, payload: Record<string, unknown>): string {
  if (host !== "cursor") {
    return "";
  }
  return payload.hook_event_name === "beforeSubmitPrompt" ? JSON.stringify({ continue: true }) : "{}";
}

/** The sound pack's player script inside the workspace (installed by the warhammer-40k-pings package). */
export function pingScript(paths: Paths): string {
  return paths.join(paths.root, ".agents", "packages", "warhammer-40k-pings", "ping.sh");
}
