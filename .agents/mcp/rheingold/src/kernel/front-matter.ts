/*
 * ---metadata---
 * type: app-source
 * @description: Front matter helpers: one value of a `key: value` line with surrounding YAML quotes removed; description (plain or folded) and tags of a YAML header. Pure.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: frontMatter from hooks/vault-index.ts (pilot S5b); earlier: frontmatterValue from catalog.ts (S2)
 */

/** A frontmatter value with surrounding YAML quotes removed. */
export function frontmatterValue(text: string, key: string): string {
  const match = text.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
  return (match?.[1]?.trim() ?? "").replace(/^(["'])(.*)\1$/, "$2").trim();
}

/** Reads `description` (plain or folded `>`/`|`) and `tags` from a YAML front matter. */
export function frontMatter(text: string): { description?: string; tags?: string } {
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!match) {
    return {};
  }
  const lines = match[1].split("\n");
  const out: { description?: string; tags?: string } = {};
  lines.forEach((line, i) => {
    const desc = /^description:\s*(.*)$/.exec(line);
    if (desc) {
      let value = desc[1].trim();
      if (value === ">" || value === "|" || value === ">-" || value === "|-" || value === "") {
        const folded: string[] = [];
        for (let j = i + 1; j < lines.length && /^\s+\S/.test(lines[j]); j++) {
          folded.push(lines[j].trim());
        }
        value = folded.join(" ");
      }
      out.description = value.replace(/^["']|["']$/g, "");
    }
    const tags = /^tags:\s*\[(.*)\]\s*$/.exec(line);
    if (tags) {
      out.tags = tags[1].split(",").map((tag) => tag.trim()).filter(Boolean).join(", ");
    }
  });
  return out;
}
