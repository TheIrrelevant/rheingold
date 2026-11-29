/*
 * ---metadata---
 * type: app-source
 * @description: SESSION_OWNERS: which feature may write each session state key (ADR 0007, enforced by features/session/store.ts since S10b).
 * @layer: shared
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: approvedPosts (12f D2); earlier: generateApproved (12f D1); earlier: archTouched (12d-4); earlier: archApproved (12d-1); earlier: create (pilot S10b, split from ports.ts for the 200-line limit)
 */
import type { SessionView } from "./ports.ts";

/**
 * Which feature may write each session key (ADR 0007, enforced since S10b). The file stays one flat JSON object;
 * `patch` throws for any other owner, and the engine's per-rule fail-open reports it.
 */
export const SESSION_OWNERS: Readonly<Record<keyof SessionView, string>> = {
  persona: "session",
  firstPrompt: "session",
  touched: "session",
  ending: "session",
  stopBlocks: "session",
  ended: "session",
  child: "session",
  profileUnlocked: "profile-lock",
  archApproved: "arch",
  archTouched: "arch",
  generateApproved: "generate",
  approvedPosts: "content-band",
  mode: "modes",
  previousPersona: "modes",
  pendingSpawns: "spawn"
};
