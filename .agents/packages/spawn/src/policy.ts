/*
 * ---metadata---
 * type: app-source
 * @description: Spawn policy: model resolution, per-provider included-model guard (spend fails closed), and the no-nested-spawn rule.
 * last-updated: 2026-11-25
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Cursor provider removed: no Cursor pool or composer default; resolveModel needs the provider's rules
 */
import type { ModelInfo } from "./provider.ts";

/** Set by a spawning server so its children can tell they are children. */
export const SPAWNER_ENV = "RHEINGOLD_SPAWNER_PID";

/** Which models a provider may use without paid credit, and its default. */
export interface ModelRules {
  defaultModel: string;
  isIncluded(model: ModelInfo): boolean;
  /** Words for the error when a paid model is refused. */
  paidHint: string;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Picks the catalog model for a request. Matches id, alias, or display name.
 * Throws when the model is unknown, or not included by the rules without `allowPaid`.
 */
export function resolveModel(catalog: ModelInfo[], requested: string | undefined, rules: ModelRules, allowPaid = false): ModelInfo {
  const wanted = normalize(requested?.trim() || rules.defaultModel);
  const found = catalog.find((model) =>
    [model.id, model.displayName, ...model.aliases].some((name) => normalize(name) === wanted)
  );
  if (!found) {
    const pool = catalog.filter((model) => rules.isIncluded(model)).map((model) => model.id);
    throw new Error(`Unknown model "${requested ?? rules.defaultModel}". Included models: ${pool.join(", ") || "none listed"}.`);
  }
  if (!rules.isIncluded(found) && !allowPaid) {
    throw new Error(`${found.id} ${rules.paidHint}. Pass allowPaid only when the user asked for it.`);
  }
  return found;
}

/** True inside a child agent: a spawner set the marker and it is not this process. */
export function isChild(env: NodeJS.ProcessEnv = process.env, pid = process.pid): boolean {
  const spawner = env[SPAWNER_ENV];
  return Boolean(spawner) && spawner !== String(pid);
}

export function assertNotChild(env: NodeJS.ProcessEnv = process.env, pid = process.pid): void {
  if (isChild(env, pid)) {
    throw new Error("A spawned agent must not spawn another agent.");
  }
}

/** Marks this process as the spawner before a child starts; children inherit the variable. */
export function markSpawner(env: NodeJS.ProcessEnv = process.env, pid = process.pid): void {
  env[SPAWNER_ENV] = String(pid);
}
