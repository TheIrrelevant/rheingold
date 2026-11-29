/*
 * ---metadata---
 * type: app-source
 * @description: Idea catalogs for creative and pennybacker modes: every idea file with full metadata, tags, a body summary and its existing output files, tag warnings and the latest analysis. Pure over the IdeaStore port; folders and the tag count come from the layout.
 * @layer: business
 * @depends: kernel/layout.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: block-list tags read as a list, like the vault naming hook (CP2 finding); earlier: create (pilot S5b): moved from ideas.ts; folders from Config
 */
import type { Layout } from "../../kernel/index.ts";

export interface IdeaCard {
  slug: string;
  path: string;
  metadata: Record<string, string>;
  tags: string[];
  summary: string;
  /** Output kind ("creative", "planning", "business") -> path, for the outputs that exist. */
  outputs: Record<string, string>;
  /** Shorthands kept for the creative mode. */
  creative?: string;
  planning?: string;
}

/** Read-only view of an idea folder; paths are workspace-relative. */
export interface IdeaStore {
  /** File names directly in a folder (not folders), in listing order; empty when it is missing. */
  files(folder: string): string[];
  read(rel: string): string;
  /** Names in `<folder>/analysis` (any entry), in listing order; empty when it is missing. */
  analyses(folder: string): string[];
}

/** All front matter keys as text; folded (`>`, `|`) and indented values are joined into one line. */
export function metadataOf(text: string): Record<string, string> {
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  const out: Record<string, string> = {};
  if (!match) {
    return out;
  }
  let key: string | undefined;
  for (const line of match[1].split("\n")) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (kv) {
      key = kv[1];
      out[key] = /^[>|]-?$/.test(kv[2].trim()) ? "" : kv[2].trim();
    } else if (key && /^\s+\S/.test(line)) {
      out[key] = `${out[key]} ${line.trim()}`.trim();
    }
  }
  return out;
}

/** Tags as an inline list (`[a, b]` or `a, b`) or a block list (`- a` lines, folded by metadataOf into "- a - b"). */
export function tagsOf(metadata: Record<string, string>): string[] {
  const raw = (metadata.tags ?? "").trim();
  if (/^-\s/.test(raw)) {
    return raw.split(/(?:^|\s)-\s+/).map((tag) => tag.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  }
  return raw.replace(/^\[|\]$/g, "").split(",").map((tag) => tag.trim()).filter(Boolean);
}

/** First words of the body after the front matter, whitespace collapsed. */
function summaryOf(text: string, limit = 500): string {
  const body = text.replace(/^---\n[\s\S]*?\n---\n?/, "").replace(/\s+/g, " ").trim();
  return body.length > limit ? `${body.slice(0, limit)}...` : body;
}

/** Every idea file in a folder, skipping INDEX.md, output files (`-<kind>.md`) and the analysis folder. */
export function catalogOf(store: IdeaStore, folder: string, outputKinds: string[], next: string, tagCount: number) {
  const output = new RegExp(`-(${outputKinds.join("|")})\\.md$`);
  const names = store.files(folder);
  const ideas: IdeaCard[] = names
    .filter((name) => name.endsWith(".md") && name !== "INDEX.md" && !output.test(name))
    .sort()
    .map((name) => {
      const text = store.read(`${folder}/${name}`);
      const slug = name.replace(/\.md$/, "");
      const metadata = metadataOf(text);
      const outputs: Record<string, string> = {};
      for (const kind of outputKinds) {
        if (names.includes(`${slug}-${kind}.md`)) {
          outputs[kind] = `${folder}/${slug}-${kind}.md`;
        }
      }
      return { slug, path: `${folder}/${name}`, metadata, tags: tagsOf(metadata), summary: summaryOf(text), outputs, creative: outputs.creative, planning: outputs.planning };
    });
  const analyses = store.analyses(folder).filter((name) => /-analysis(-\d+)?\.md$/.test(name)).sort();
  return {
    ideas,
    tagWarnings: ideas.filter((idea) => idea.tags.length !== tagCount).map((idea) => `${idea.slug}: ${idea.tags.length} tags (rule: exactly ${tagCount})`),
    latestAnalysis: analyses.length ? `${folder}/analysis/${analyses[analyses.length - 1]}` : undefined,
    next
  };
}

export function ideasCatalog(store: IdeaStore, layout: Layout) {
  return catalogOf(store, layout.ideas, ["creative", "planning"],
    `Search news and GitHub per idea by its tags, rank all ideas, write ${layout.ideas}/analysis/<YYYY-MM-DD>-analysis.md, then go deep on rank 1 only.`,
    layout.ideaTags);
}

export function moneyCatalog(store: IdeaStore, layout: Layout) {
  return catalogOf(store, layout.research, ["business", "planning"],
    `Check each claim, rank ideas by realistic net result, write ${layout.research}/analysis/<YYYY-MM-DD>-analysis.md, then write <idea>-business.md (6 months, 1 year, 2 years; low, base, high) and <idea>-planning.md for the chosen idea.`,
    layout.ideaTags);
}
