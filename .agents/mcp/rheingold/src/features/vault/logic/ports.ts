/*
 * ---metadata---
 * type: app-source
 * @description: Vault ports and names: VaultTree (the folder tree the INDEX.md rebuild reads and writes) and VaultNames (folder names, tag count and main folder descriptions, derived from the layout).
 * @layer: business
 * @depends: kernel/layout.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a)
 */
import type { Layout } from "../../../kernel/index.ts";

/** The vault folder tree, absolute paths. */
export interface VaultTree {
  exists(path: string): boolean;
  /** Entry names of a folder. */
  list(dir: string): string[];
  isDir(path: string): boolean;
  read(path: string): string;
  write(path: string, text: string): void;
}

/** Workspace-relative folder names the vault rules use. */
export interface VaultNames {
  knowledge: string;
  agency: string;
  ideas: string;
  archive: string;
  reports: string;
  ideaTags: number;
  /** Main folder name (below `knowledge`) -> what it holds, in index order. */
  folders: Record<string, string>;
}

/** The names from the workspace layout; main folders are the `index` entries directly below `knowledge`. */
export function vaultNames(layout: Layout): VaultNames {
  const prefix = `${layout.knowledge}/`;
  const folders: Record<string, string> = {};
  for (const [path, text] of Object.entries(layout.index)) {
    const name = path.startsWith(prefix) ? path.slice(prefix.length) : "";
    if (name && !name.includes("/")) folders[name] = text;
  }
  return {
    knowledge: layout.knowledge,
    agency: layout.agency,
    ideas: layout.ideas,
    archive: layout.brand.archive,
    reports: layout.brand.reports,
    ideaTags: layout.ideaTags,
    folders
  };
}
