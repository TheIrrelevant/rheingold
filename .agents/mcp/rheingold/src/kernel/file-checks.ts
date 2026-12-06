/*
 * ---metadata---
 * type: app-source
 * @description: Pure file content checks: metadata header rule per extension (first 20 lines), Turkish characters, lines a write adds, metadata preview for metadata-first reads.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: blockedChars presets and newBlockedLines (Config.blockedChars is read, 2026-11-30); earlier: create (pilot S2): moved from hooks/rules.ts; hasMetadata now takes the extension (callers derive it through Paths)
 */

// c-cedilla, g-breve, dotless i, o-umlaut, s-cedilla, u-umlaut and their capitals, plus dotted capital I.
const TURKISH = /[\u00e7\u011f\u0131\u00f6\u015f\u00fc\u00c7\u011e\u0130\u00d6\u015e\u00dc]/;

/** Metadata header check for a lower-case extension (no dot). Undefined means the file type has no metadata rule. */
export function metadataRule(ext: string, content: string): boolean | undefined {
  const head = content.split("\n").slice(0, 20).join("\n");
  switch (ext) {
    case "md":
      return content.startsWith("---");
    case "ts": case "tsx": case "js": case "jsx": case "mjs": case "cjs":
    case "java": case "go": case "swift": case "kt": case "c": case "cpp": case "cs":
      return /---metadata---|@file|@description/.test(head);
    case "py": case "sh": case "yaml": case "yml": case "rb":
      return head.includes("---metadata---");
    case "css": case "scss": case "less":
      return /\/\*.*metadata|---metadata---/.test(head);
    case "html": case "xml":
      return /<!--.*metadata|---metadata---/.test(head);
    default:
      return undefined;
  }
}

export function hasTurkish(text: string): boolean {
  return TURKISH.test(text);
}

/** Characters blocked in files (Config.blockedChars): a preset name or the characters themselves. */
export interface BlockedChars {
  /** Words for messages, such as "Turkish". */
  name: string;
  pattern: RegExp;
}

const PRESETS: Record<string, BlockedChars> = { turkish: { name: "Turkish", pattern: TURKISH } };

/** Config.blockedChars -> the check: "turkish" is a preset; any other text blocks its own characters; empty blocks nothing. */
export function blockedChars(value: string | undefined): BlockedChars | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  const preset = PRESETS[text.toLowerCase()];
  if (preset) return preset;
  const chars = [...new Set(text)].map((c) => c.replace(/[\\\]^-]/g, "\\$&")).join("");
  return { name: `blocked (${text})`, pattern: new RegExp(`[${chars}]`, "u") };
}

/** Lines in `after` that carry blocked characters and did not exist in `before`. */
export function newBlockedLines(blocked: BlockedChars | undefined, before: string, after: string): string[] {
  if (!blocked) return [];
  const old = new Set(before.split("\n"));
  return after.split("\n").filter((line) => blocked.pattern.test(line) && !old.has(line));
}

/** Lines in `after` that carry Turkish characters and did not exist in `before`. */
export function newTurkishLines(before: string, after: string): string[] {
  return newBlockedLines(PRESETS.turkish, before, after);
}

/** The metadata block of a file, or undefined when it has none. */
export function metadataPreview(content: string): string | undefined {
  const lines = content.split("\n");
  if (lines[0]?.trim() === "---") {
    const end = lines.indexOf("---", 1);
    return lines.slice(1, end > 0 ? end : 15).join("\n");
  }
  const start = lines.findIndex((line) => line.includes("---metadata---"));
  if (start >= 0 && start < 20) {
    const end = lines.findIndex((line, i) => i > start && /---end-metadata---|\*\//.test(line));
    return lines.slice(start + 1, end > 0 ? end : start + 15).join("\n");
  }
  const tag = lines.slice(0, 20).find((line) => /@description|@file/.test(line));
  return tag?.trim();
}
