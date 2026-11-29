/*
 * ---metadata---
 * type: app-source
 * @description: Hash adapter over node:crypto (sha1 hex, as plan-calendar.ts and the calendar bridge cache use it).
 * @layer: infra
 * @depends: node:crypto, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { createHash } from "node:crypto";
import type { Hash } from "../kernel/index.ts";

export function createHasher(): Hash {
  return { sha1: (text) => createHash("sha1").update(text).digest("hex") };
}
