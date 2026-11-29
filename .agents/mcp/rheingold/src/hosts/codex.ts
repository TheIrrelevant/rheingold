/*
 * ---metadata---
 * type: app-source
 * @description: Codex host boundary: rewrites Codex hook payloads (shell tools, apply_patch) into the Claude-shaped payloads the existing checks know; replies use the Claude wire format, which Codex shares. Path resolution and the before-text come in as HostDeps.
 * @layer: backend
 * @depends: kernel/types.ts, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: moved from hooks/codex.ts, node:path and infra replaced by HostDeps (pilot S8b); earlier: before-text through hosts/snapshot.ts (pilot S7a); earlier: Payload type from kernel/types.ts (pilot S3, cycle C2); earlier: first version
 */
import type { HostDeps, Payload } from "../kernel/index.ts";

/** Codex shell tool names (several Codex versions); all become the Claude "Bash" tool. */
const SHELL = new Set(["bash", "shell", "local_shell", "exec_command", "unified_exec", "container.exec", "exec"]);
const PATCH = new Set(["apply_patch", "applypatch", "edit"]);

/** A command given as a string, an argv array (["bash", "-lc", "..."]) or under `cmd`. */
function commandText(input: Record<string, unknown>): string | undefined {
  const raw = input.command ?? input.cmd;
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    const parts = raw.map(String);
    const flag = parts.findIndex((p) => p === "-lc" || p === "-c");
    return flag >= 0 && parts[flag + 1] !== undefined ? parts.slice(flag + 1).join(" ") : parts.join(" ");
  }
  return undefined;
}

/** The patch text wherever Codex put it (`input`, `patch`, or any string field). */
function patchText(input: unknown): string | undefined {
  if (typeof input === "string") return input.includes("*** Begin Patch") ? input : undefined;
  if (input && typeof input === "object") {
    for (const value of Object.values(input as Record<string, unknown>)) {
      const found = patchText(value);
      if (found) return found;
    }
  }
  return undefined;
}

interface PatchFile {
  path: string;
  kind: "add" | "update" | "delete";
  added: string[];
}

/** Files touched by an apply_patch body and the lines each adds. */
export function parsePatch(text: string): PatchFile[] {
  const files: PatchFile[] = [];
  let current: PatchFile | undefined;
  for (const line of text.split("\n")) {
    const head = /^\*\*\* (Add|Update|Delete) File: (.+)$/.exec(line);
    const move = /^\*\*\* Move to: (.+)$/.exec(line);
    if (head) {
      current = { path: head[2].trim(), kind: head[1].toLowerCase() as PatchFile["kind"], added: [] };
      files.push(current);
    } else if (move && current) {
      files.push({ path: move[1].trim(), kind: "add", added: [] });
    } else if (current && line.startsWith("+") && !line.startsWith("+++")) {
      current.added.push(line.slice(1));
    }
  }
  return files;
}

/**
 * Claude-shaped payloads for one Codex payload. A patch becomes one Write per file: a new file carries its
 * full content (metadata and Turkish checks run as for Write); an updated file carries its current text plus
 * the added lines, so the header stays and only the new lines count as added; a deleted file carries no
 * content, so only the path rules (profile lock, content band) apply.
 */
export function fromCodex(root: string, payload: Payload, deps: HostDeps): Payload[] {
  const tool = (payload.tool_name ?? "").toLowerCase();
  const input = payload.tool_input ?? {};
  if (SHELL.has(tool)) {
    const command = commandText(input);
    return [{ ...payload, tool_name: "Bash", tool_input: command === undefined ? input : { ...input, command } }];
  }
  const patch = PATCH.has(tool) ? patchText(input) : undefined;
  if (!patch) return [payload];
  return parsePatch(patch).map((file) => {
    const path = deps.paths.isAbsolute(file.path) ? file.path : deps.paths.resolve(payload.cwd ?? root, file.path);
    const before = file.kind === "add" ? "" : (deps.snapshot.before(path) ?? "");
    const content = file.kind === "delete" ? undefined : [before, ...file.added].filter((part) => part !== "").join("\n");
    return { ...payload, tool_name: "Write", tool_input: content === undefined ? { file_path: path } : { file_path: path, content } };
  });
}
