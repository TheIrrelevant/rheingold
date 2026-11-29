/*
 * ---metadata---
 * type: app-source
 * @description: Pi host binding for the rheingold hooks: forwards Pi events to `hook.ts pi` and applies its replies (block a tool call, add context, keep the agent going on a Stop block). No rules live here.
 * last-updated: 2026-11-25
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: persona-first skills: loads the session persona's skill folder (hook.ts pi-skills) and reloads once the persona changes; never in a spawned child
 * @depends: ../../.agents/mcp/rheingold/src/hook.ts
 */
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const HOOK = join(root, ".agents", "mcp", "rheingold", "src", "hook.ts");
const NODE = process.env.RHEINGOLD_NODE ?? "node";
const TIMEOUT_MS = 10_000;

interface Reply {
  decision?: string;
  reason?: string;
  hookSpecificOutput?: { permissionDecision?: string; permissionDecisionReason?: string; additionalContext?: string };
}

interface Skills {
  persona?: string;
  child?: boolean;
  skillPath?: string;
}

/** Runs one hook event (mode pi) or query (mode pi-skills). A broken or slow hook never blocks work: it reports to stderr and allows. */
function runHook(payload: Record<string, unknown>, mode = "pi"): Promise<Reply & Skills> {
  return new Promise((done) => {
    const child = spawn(NODE, ["--experimental-strip-types", HOOK, mode], { cwd: root, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      process.stderr.write(`rheingold hook timeout (${String(payload.hook_event_name)})\n`);
      done({});
    }, TIMEOUT_MS);
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      process.stderr.write(`rheingold hook error: ${error.message}\n`);
      done({});
    });
    child.on("close", () => {
      clearTimeout(timer);
      if (err) process.stderr.write(err);
      try {
        done(out.trim() ? (JSON.parse(out) as Reply & Skills) : {});
      } catch {
        done({});
      }
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

interface Ctx {
  cwd: string;
  sessionManager: { getSessionId(): string };
}

function base(ctx: Ctx, event: string): Record<string, unknown> {
  return { hook_event_name: event, session_id: `pi-${ctx.sessionManager.getSessionId()}`, cwd: ctx.cwd };
}

/** Text of a tool result's content blocks, for PostToolUse checks that read the response. */
function resultText(content: unknown): string {
  if (!Array.isArray(content)) return "";
  return content.map((block) => (block && typeof block === "object" && "text" in block ? String(block.text) : "")).join("\n");
}

// Pi's extension API is typed loosely here so the binding needs no Pi types at load time.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function rheingold(pi: any): void {
  // Persona whose skills this runtime loaded; a reload builds a fresh runtime, so it is re-read in resources_discover.
  let loadedPersona = "";

  // Persona-first skills: no host loads the whole catalog (.pi/settings.json excludes it); only the session persona's folder.
  pi.on("resources_discover", async (_event: unknown, ctx: Ctx) => {
    const skills = await runHook(base(ctx, "PiSkills"), "pi-skills");
    loadedPersona = skills.persona ?? "";
    return skills.skillPath ? { skillPaths: [skills.skillPath] } : undefined;
  });

  pi.registerCommand("rheingold-skills", {
    description: "Reload Pi so it loads the skills of the session persona",
    handler: async (_args: string, ctx: { reload(): Promise<void> }) => {
      await ctx.reload();
      return;
    }
  });

  // After persona_select, a bare persona id or a mode switch: reload once Pi is idle. A spawned child keeps its --skill set.
  pi.on("agent_settled", async (_event: unknown, ctx: Ctx) => {
    const skills = await runHook(base(ctx, "PiSkills"), "pi-skills");
    if (skills.child || (skills.persona ?? "") === loadedPersona) return;
    pi.sendUserMessage("/rheingold-skills", { expandPromptTemplates: true });
  });

  pi.on("before_agent_start", async (event: { messageType?: string; prompt?: string }, ctx: Ctx) => {
    if (event.messageType !== "user") return undefined;
    const reply = await runHook({ ...base(ctx, "UserPromptSubmit"), prompt: event.prompt ?? "" });
    // Always one message: the spawn provider reads it as proof that the hooks are loaded.
    const text = reply.hookSpecificOutput?.additionalContext ?? "rheingold hooks active.";
    return { message: { customType: "rheingold", content: text, display: false } };
  });

  pi.on("tool_call", async (event: { toolName: string; input: Record<string, unknown> }, ctx: Ctx) => {
    const reply = await runHook({ ...base(ctx, "PreToolUse"), tool_name: event.toolName, tool_input: event.input });
    const out = reply.hookSpecificOutput;
    return out?.permissionDecision === "deny" ? { block: true, reason: out.permissionDecisionReason ?? "Blocked by rheingold hook" } : undefined;
  });

  pi.on("tool_result", async (event: { toolName: string; input: Record<string, unknown>; content: unknown; isError?: boolean }, ctx: Ctx) => {
    if (event.isError) return undefined;
    const reply = await runHook({
      ...base(ctx, "PostToolUse"),
      tool_name: event.toolName,
      tool_input: event.input,
      tool_response: resultText(event.content)
    });
    const text = reply.hookSpecificOutput?.additionalContext;
    if (!text || !Array.isArray(event.content)) return undefined;
    return { content: [...event.content, { type: "text", text }] };
  });

  pi.on("agent_before_settle", async (event: { entries: unknown[] }, ctx: Ctx) => {
    const reply = await runHook(base(ctx, "Stop"));
    if (reply.decision !== "block" || !reply.reason) return undefined;
    return {
      entries: [...event.entries, { type: "custom_message", customType: "rheingold", content: reply.reason, display: true }],
      continue: true
    };
  });
}
