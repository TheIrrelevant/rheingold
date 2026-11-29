/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/notes.ts in S11b): Shim: experience search and add moved to src/features/experience (pilot S5a); the old root-based signatures stay for notes.test.ts until S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/experience; this file wires real adapters per call
 */
import { addExperience, createExperienceStore, searchExperience, type ExperienceHit } from "../features/experience/index.ts";
import { createClock, createFs, createPaths } from "../infra/index.ts";

export type { ExperienceHit } from "../features/experience/index.ts";

const store = (root: string) => createExperienceStore(createFs(), createPaths(root));

export function experienceSearch(root: string, query: string, project = ""): ExperienceHit[] {
  return searchExperience(store(root), query, project);
}

export function experienceAdd(root: string, project: string, kind: "do" | "do-not", lesson: string): string {
  return addExperience(store(root), createClock(), project, kind, lesson);
}
