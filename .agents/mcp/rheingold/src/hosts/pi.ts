/*
 * ---metadata---
 * type: app-source
 * @description: Pi host boundary: rewrites the payloads sent by the Pi extension (.pi/extensions/rheingold.ts) into the Claude-shaped payloads the existing checks know; replies use the Claude wire format. Path resolution and the before-text come in as HostDeps.
 * @layer: backend
 * @depends: kernel/types.ts, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: moved from hooks/pi.ts, node:path / node:fs / infra replaced by HostDeps, piSkills moved to features/session (pilot S8c); earlier: before-text through hosts/snapshot.ts (pilot S7a); earlier: Payload type from kernel/types.ts (pilot S3, cycle C2)
 */
import type { HostDeps, Payload } from "../kernel/index.ts";

/** Pi built-in tool name -> Claude tool name. MCP tools (mcp__<server>__<tool>) keep their name. */
const TOOLS: Record<string, string> = {
  read: "Read",
  write: "Write",
  edit: "Edit",
  bash: "Bash",
  grep: "Grep",
  find: "Glob",
  ls: "LS"
};

interface PiEdit {
  oldText: string;
  newText: string;
}

function isEdit(value: unknown): value is PiEdit {
  const edit = value as PiEdit;
  return Boolean(edit) && typeof edit.oldText === "string" && typeof edit.newText === "string";
}

/** Every edit in a Pi edit input: `edits` as an array, a JSON string or one object, plus a legacy top-level pair. */
export function piEdits(input: Record<string, unknown>): PiEdit[] {
  let raw: unknown = input.edits;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = undefined;
    }
  }
  const list = Array.isArray(raw) ? raw.filter(isEdit) : isEdit(raw) ? [raw] : [];
  return isEdit(input) ? [...list, { oldText: input.oldText, newText: input.newText }] : list;
}

/** File text after Pi's edits, each matched against the original text; undefined when one does not match. */
export function applyPiEdits(before: string, edits: PiEdit[]): string | undefined {
  const spans: { at: number; end: number; text: string }[] = [];
  for (const edit of edits) {
    const at = before.indexOf(edit.oldText);
    if (at < 0 || edit.oldText === "") return undefined;
    spans.push({ at, end: at + edit.oldText.length, text: edit.newText });
  }
  spans.sort((a, b) => b.at - a.at);
  let after = before;
  for (const span of spans) after = after.slice(0, span.at) + span.text + after.slice(span.end);
  return after;
}

/** The Claude-shaped payload for one Pi payload. */
export function fromPi(root: string, payload: Payload, deps: HostDeps): Payload {
  const name = payload.tool_name ?? "";
  const input = payload.tool_input ?? {};
  const cwd = payload.cwd ?? root;
  const full = (path: unknown): string | undefined =>
    typeof path === "string" && path !== "" ? (deps.paths.isAbsolute(path) ? path : deps.paths.resolve(cwd, path)) : undefined;
  if (name === "codemode") {
    const code = typeof input.code === "string" ? input.code : Object.values(input).find((v) => typeof v === "string");
    return { ...payload, tool_input: code === undefined ? input : { ...input, code } };
  }
  const tool = TOOLS[name];
  if (!tool) return payload;
  const path = full(input.path);
  switch (tool) {
    case "Bash":
      return { ...payload, tool_name: tool };
    case "Write":
      return { ...payload, tool_name: tool, tool_input: { file_path: path, content: input.content } };
    case "Edit": {
      // Pi applies several edits at once; the checks see the whole result as one Write.
      const before = path ? deps.snapshot.before(path) : undefined;
      const after = before === undefined ? undefined : applyPiEdits(before, piEdits(input));
      // An edit that cannot apply fails in the tool itself; the path rules still run.
      return { ...payload, tool_name: "Write", tool_input: after === undefined ? { file_path: path } : { file_path: path, content: after } };
    }
    default:
      return { ...payload, tool_name: tool, tool_input: path ? { ...input, file_path: path, path } : input };
  }
}
