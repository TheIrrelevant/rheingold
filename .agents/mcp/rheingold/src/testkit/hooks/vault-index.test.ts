/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/vault-index.ts in S11b): Shim: the vault INDEX.md rebuild moved to src/features/vault (pilot S7a). Keeps the old vault-dir and root-based API for hooks/adapters.ts and the tests, with the legacy fixed folder names and descriptions (equal to the workspace config), until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/vault
 */
import * as vault from "../../features/vault/index.ts";
import { createFs, createPaths } from "../../infra/index.ts";

export { INDEX_FILE } from "../../features/vault/index.ts";
export { frontMatter } from "../../kernel/front-matter.ts";

/** The main folders and what each one holds (from VAULT/AGENTS.md). */
export const MAIN_FOLDERS: Record<string, string> = {
  "1-Profile": "CV and general facts about the user. Single source of truth about the user. Locked (Protocol B).",
  "2-Ideas": "One idea per file, README style, with 5 tags each.",
  "3-Agency": "Social media brands as <Platform>/<Brand>/ with guideline, strategy, content, reports and past posts.",
  "4-Architecture": "Architecture portfolio: Published (on an online portfolio) and In Progress.",
  "5-Photography": "Photo archive and shot references to take.",
  "6-Art": "Drawings, art ideas, finished works.",
  "7-Pennybacker": "Money-making ideas and claims, fact-checked, with business model, realistic profit and loss, and a step-by-step plan."
};

/** Legacy fixed names until the hook rules take Config in S9. */
export const LEGACY_NAMES: vault.VaultNames = {
  knowledge: "VAULT",
  agency: "VAULT/3-Agency",
  ideas: "VAULT/2-Ideas",
  archive: "5-Archive",
  reports: "4-Reports",
  ideaTags: 5,
  folders: MAIN_FOLDERS
};

const deps = (root: string): vault.VaultDeps => ({ paths: createPaths(root), tree: vault.createVaultTree(createFs()), names: LEGACY_NAMES });
const today = () => new Date().toISOString().slice(0, 10);

export const buildIndex = (dir: string, main: string, date: string): string => vault.buildIndex(deps(dir), dir, main, date);

export const writeIndex = (dir: string, main: string, date = today()): boolean => vault.writeIndex(deps(dir), dir, main, date);

export const mainFolderOf = (dir: string, path: string): string | undefined => vault.mainFolderOf(deps(dir), dir, path);

export const onVaultChange = (root: string, path: string | undefined, command: string | undefined, cwd?: string): void =>
  vault.onVaultChange(deps(root), today, path, command, cwd);
