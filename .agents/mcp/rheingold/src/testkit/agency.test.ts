/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/agency.ts in S11b): Shim: brand listing and agency_open moved to src/features/agency (pilot S5b); the old root-based signatures read the workspace config per call until S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/agency; layout and texts from rheingold.config.json
 */
import * as agency from "../features/agency/index.ts";
import { createConfig } from "../infra/config.ts";
import { createFs, createPaths } from "../infra/index.ts";

export type { FileCard } from "../features/agency/index.ts";

const store = (root: string) => agency.createAgencyStore(createFs(), createPaths(root));

export const listBrands = (root: string): string[] => agency.listBrands(store(root), createConfig(root));
export const openBrand = (root: string, brand: string) => agency.openBrand(store(root), createConfig(root), brand);
