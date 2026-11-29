/*
 * ---metadata---
 * type: app-source
 * @description: Clock adapters: the system clock and a fixed clock for tests and fakes.
 * @layer: infra
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import type { Clock } from "../kernel/index.ts";

export function createClock(): Clock {
  return { now: () => new Date() };
}

export function fixedClock(at: Date): Clock {
  return { now: () => new Date(at.getTime()) };
}
