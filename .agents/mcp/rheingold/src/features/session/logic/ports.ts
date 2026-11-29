/*
 * ---metadata---
 * type: app-source
 * @description: Ports the session rules own: ChildMarker (the spawn persona marker in a child's prompt, implemented over @rheingold/spawn in features/session/external.ts) and the session deps bags for the gate and the end protocol.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b)
 */
import type { Git, Paths, SessionPort } from "../../../kernel/index.ts";

/** Reads the persona marker a spawned child carries in its prompt. */
export interface ChildMarker {
  parse(prompt: string): string | undefined;
}

export interface GateDeps {
  session: SessionPort;
  marker: ChildMarker;
  /** True for a persona id with an identity.md. */
  personaExists(id: string): boolean;
  userName: string;
}

export interface EndDeps {
  session: SessionPort;
  git: Git;
  paths: Paths;
  /** True when a file exists. */
  exists(path: string): boolean;
  userName: string;
}
