/*
 * ---metadata---
 * type: app-source
 * @description: Workspace layout model shared with the public copy (same keys and template tokens as rheingold.config.example.json): Layout type, merge over defaults, name templates compiled into patterns. Pure: the file read lives in infra/config.ts.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: contentPathPattern for the band hook (pilot S9c); earlier: create (pilot S4): pure parts of the public layout.ts, without its file read and module cache
 */

export interface BrandFolders {
  guideline: string;
  strategy: string;
  content: string;
  reports: string;
  archive: string;
}

/** Every path is workspace-relative with forward slashes. Templates use <YYYY>, <YYYY-MM>, <YYYY-MM-DD>, <Month>, <kind>. */
export interface Layout {
  knowledge: string;
  profile: string;
  ideas: string;
  research: string;
  agency: string;
  brand: BrandFolders;
  contentFile: string;
  archiveName: string;
  reportName: string;
  ideaTags: number;
  spawnLog: string;
  spawnStop: string;
  index: Record<string, string>;
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const PATH_KEYS = ["knowledge", "profile", "ideas", "research", "agency", "spawnLog", "spawnStop"] as const;

export const cleanPath = (path: string): string => path.split("\\").join("/").replace(/^\.\/|\/+$/g, "");

/** A layout over a base: brand folders merge key by key, `index` replaces as a whole, paths are cleaned. */
export function mergeLayout(base: Layout, over: Partial<Layout>): Layout {
  const layout: Layout = { ...base, ...over, brand: { ...base.brand, ...(over.brand ?? {}) }, index: over.index ?? base.index };
  for (const key of PATH_KEYS) layout[key] = cleanPath(layout[key]);
  return layout;
}

export const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A name template as a regex body; the date and month parts become named groups once each. */
export function templateBody(template: string): string {
  let body = escapeRegex(template);
  const once = (token: string, group: string, plain: string) => {
    const parts = body.split(escapeRegex(token));
    if (parts.length > 1) body = parts[0] + group + parts.slice(1).join(plain);
  };
  once("<YYYY-MM-DD>", "(?<fy>\\d{4})-(?<fm>\\d{2})-(?<fd>\\d{2})", "\\d{4}-\\d{2}-\\d{2}");
  once("<YYYY-MM>", "\\d{4}-\\d{2}", "\\d{4}-\\d{2}");
  once("<YYYY>", "(?<y>\\d{4})", "\\d{4}");
  once("<Month>", `(?<month>${MONTHS.join("|")})`, `(?:${MONTHS.join("|")})`);
  once("<kind>", "(?<kind>post|story)", "(?:post|story)");
  return body;
}

/** Root-relative brand subfolder pattern: <agency>/<platform>/<brand>/<folder>/(rest). */
export function brandFolder(layout: Layout, folder: keyof BrandFolders): RegExp {
  return new RegExp(`^${escapeRegex(layout.agency)}/[^/]+/[^/]+/${escapeRegex(layout.brand[folder])}/(.+)$`);
}

/** A monthly content file, root-relative. */
export function contentFilePattern(layout: Layout): RegExp {
  return new RegExp(`^${escapeRegex(layout.agency)}/[^/]+/[^/]+/${escapeRegex(layout.brand.content)}/${templateBody(layout.contentFile)}$`, "i");
}

/** The content file's own name anywhere in a shell command. */
/** A monthly content file at the end of an absolute path, either separator (the content band hook's test). */
export function contentPathPattern(layout: Layout): RegExp {
  const sep = "[\\\\/]";
  const part = "[^\\\\/]+";
  const folders = layout.agency.split("/").map(escapeRegex);
  const file = templateBody(layout.contentFile).split("/").join(sep);
  return new RegExp(`${sep}${[...folders, part, part, escapeRegex(layout.brand.content)].join(sep)}${sep}${file}$`, "i");
}

export function contentNamePattern(layout: Layout): RegExp {
  return new RegExp(templateBody(layout.contentFile.split("/").at(-1) ?? layout.contentFile), "i");
}
