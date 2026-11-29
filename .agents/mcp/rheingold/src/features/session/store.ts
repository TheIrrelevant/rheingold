/*
 * ---metadata---
 * type: app-source
 * @description: Session state store (SessionPort) over TempStore: <tmpdir>/rheingold-session/<id>.json (F9), one flat JSON object as before. `patch` writes one key and only for its owner in SESSION_OWNERS (ADR 0007); any other owner throws. No whole-state write.
 * @layer: data
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: owner enforced, replace removed (pilot S10b); earlier: create (pilot S7a)
 */
import { SESSION_OWNERS, type SessionPort, type SessionView, type TempStore } from "../../kernel/index.ts";

export type SessionStore = SessionPort;

export function createSessionStore(temp: TempStore): SessionStore {
  const read = (id: string): SessionView => {
    try {
      const text = temp.read("session", id);
      return text === undefined ? {} : (JSON.parse(text) as SessionView);
    } catch {
      return {};
    }
  };
  return {
    read,
    patch: (id, owner, key, value) => {
      if (SESSION_OWNERS[key] !== owner) {
        throw new Error(`session state: ${owner} may not write ${String(key)} (owner: ${SESSION_OWNERS[key] ?? "none"})`);
      }
      temp.write("session", id, JSON.stringify({ ...read(id), [key]: value }));
    }
  };
}
