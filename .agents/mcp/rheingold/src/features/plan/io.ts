/*
 * ---metadata---
 * type: app-source
 * @description: PlanStore over the Fs and Paths ports: <root>/plan.md.
 * @layer: data
 * @depends: kernel/ports.ts, features/plan/logic/{ports,constants}.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { Fs, Paths } from "../../kernel/index.ts";
import { PLAN_FILE } from "./logic/constants.ts";
import type { PlanStore } from "./logic/ports.ts";

export function createPlanStore(fs: Fs, paths: Paths): PlanStore {
  const file = paths.join(paths.root, PLAN_FILE);
  return {
    read: () => (fs.exists(file) ? fs.read(file) : undefined),
    write: (text) => fs.write(file, text)
  };
}
