/*
 * ---metadata---
 * type: app-source
 * @description: Log adapter: one line per message on stderr (stdout carries MCP and hook replies, so it stays clean).
 * @layer: infra
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import type { Log } from "../kernel/index.ts";

export function createLog(write: (text: string) => void = (text) => process.stderr.write(text)): Log {
  return { error: (message) => write(`${message}\n`) };
}
