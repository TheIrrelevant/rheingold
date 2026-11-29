/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/ideas.ts in S11b): Shim: idea and money catalogs moved to src/features/ideas (pilot S5b); the old root-based signatures read the workspace config per call until S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/ideas; folders and tag count from rheingold.config.json
 */
import * as ideas from "../features/ideas/index.ts";
import { createConfig } from "../infra/config.ts";
import { createFs, createPaths } from "../infra/index.ts";

export { metadataOf, tagsOf } from "../features/ideas/index.ts";
export type { IdeaCard } from "../features/ideas/index.ts";

const store = (root: string) => ideas.createIdeaStore(createFs(), createPaths(root));

export const ideasCatalog = (root: string) => ideas.ideasCatalog(store(root), createConfig(root).layout);
export const moneyCatalog = (root: string) => ideas.moneyCatalog(store(root), createConfig(root).layout);
