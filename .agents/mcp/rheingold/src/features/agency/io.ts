/*
 * ---metadata---
 * type: app-source
 * @description: AgencyStore over the Fs and Paths ports: sorted sub-folders and recursive markdown cards with their front matter description.
 * @layer: data
 * @depends: kernel/ports.ts, kernel/front-matter.ts, features/agency/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b)
 */
import { frontMatter, type Fs, type Paths } from "../../kernel/index.ts";
import type { AgencyStore, FileCard } from "./logic.ts";

export function createAgencyStore(fs: Fs, paths: Paths): AgencyStore {
  const at = (rel: string) => paths.join(paths.root, rel);
  const isDir = (path: string) => fs.stat(path)?.isDirectory === true;
  const dirs = (rel: string): string[] =>
    fs.exists(at(rel)) ? fs.list(at(rel)).filter((name) => !name.startsWith(".") && isDir(paths.join(at(rel), name))).sort() : [];
  const cards = (rel: string): FileCard[] => {
    if (!fs.exists(at(rel))) return [];
    return fs
      .list(at(rel))
      .filter((name) => !name.startsWith(".") && name !== "INDEX.md")
      .sort()
      .flatMap((name) => {
        const path = paths.join(rel, name);
        if (isDir(at(path))) return cards(path);
        return name.endsWith(".md") ? [{ path, description: frontMatter(fs.read(at(path)) ?? "").description }] : [];
      });
  };
  return { dirs, cards };
}
