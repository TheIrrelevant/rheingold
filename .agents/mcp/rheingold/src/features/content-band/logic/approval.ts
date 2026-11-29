/*
 * ---metadata---
 * type: app-source
 * @description: User approval of content-band posts (ADR 0014, from the public copy's band-approval): the user's own prompt "approve P03 P04" (also "approve post 3, 4") opens the master -> approved move for exactly those posts, that turn only; children never open it. Pure over SessionPort.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D2, ADR 0014)
 */
import type { SessionPort } from "../../../kernel/index.ts";

/** "approve P03 P04", "approve post 3, 4". Read only from the user's own text. */
const APPROVE = /\bapprove((?:[\s,]+(?:post\s*)?p?\d+\b)+)/gi;

/** Post ids without leading zeros, so "P03", "3" and "03" match. */
export const normalizePostId = (id: string): string => String(Number(id.replace(/\D/g, "")));

/** Post ids the prompt approves; empty when it has no approve phrase. */
export function approvedIds(prompt: string): string[] {
  const ids = new Set<string>();
  for (const match of prompt.matchAll(APPROVE)) for (const id of match[1].match(/\d+/g) ?? []) ids.add(normalizePostId(id));
  return [...ids];
}

/** User prompt: open the approved move for the named posts in this turn; every other prompt closes it. */
export function onApprovalPrompt(session: SessionPort, userName: string, id: string, prompt: string): string | undefined {
  const state = session.read(id);
  const ids = state.child ? [] : approvedIds(prompt);
  if (ids.join(",") !== (state.approvedPosts ?? []).join(",")) session.patch(id, "content-band", "approvedPosts", ids);
  return ids.length
    ? `Content band: ${userName} approved post(s) ${ids.join(", ")} in their own message. Moving exactly these posts from master to approved is open for this turn only.`
    : undefined;
}
