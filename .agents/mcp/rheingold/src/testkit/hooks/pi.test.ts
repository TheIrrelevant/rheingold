/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/pi.ts in S11b): Shim until S11: the legacy Pi host signatures (fromPi(root, payload), piSkills(root, session)) over hosts/pi.ts and features/session createPiSkills, with deps built from infra per call. Only tests import it.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: shim over hosts/pi.ts and features/session (pilot S8c)
 * @depends: hosts/index.ts, features/session/index.ts, infra/index.ts
 */
import * as session from "../../features/session/index.ts";
import { createEditSnapshot, fromPi as rewrite } from "../../hosts/index.ts";
import { createFs, createPaths, createTempStore } from "../../infra/index.ts";
import type { Payload } from "../../kernel/types.ts";

export { applyPiEdits, piEdits } from "../../hosts/index.ts";
export type { PiSkills } from "../../features/session/index.ts";

export function fromPi(root: string, payload: Payload): Payload {
  return rewrite(root, payload, { paths: createPaths(root), snapshot: createEditSnapshot(createFs()) });
}

export function piSkills(root: string, id: string): session.PiSkills {
  return session.createPiSkills(session.createSessionStore(createTempStore()), createFs(), createPaths(root))(id);
}
