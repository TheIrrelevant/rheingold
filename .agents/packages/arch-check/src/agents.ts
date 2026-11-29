/*
 * ---metadata---
 * type: library-source
 * @description: Reads a package AGENTS.md text: front matter `profile:` / `layer:` / `kind:` and the `## Legacy`, `## Adapters` (Profile C) `## Entry` and `## Pure` (Profile C) lists (one backticked package-relative path per bullet). Pure.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Adapters, Entry and Pure lists for Profile C (rheingold close-out C1); earlier: create (rheingold pilot S1b)
 */

export type AgentsInfo = { profile?: string; layer?: string; kind?: string; legacy: string[]; adapters: string[]; entries: string[]; pure: string[] };

function field(head: string, name: string): string | undefined {
  return new RegExp(`^${name}:\\s*(\\S+)\\s*$`, "m").exec(head)?.[1];
}

/** Backticked package-relative paths, one per bullet, under `## <title>`. */
function listSection(text: string, title: string): string[] {
  const section = new RegExp(`^## ${title}\\b.*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m").exec(text)?.[1] ?? "";
  const paths: string[] = [];
  for (const line of section.split("\n")) {
    const path = /^\s*-\s+`([^`]+)`/.exec(line)?.[1];
    if (path) paths.push(path);
  }
  return paths;
}

export function readAgents(text: string): AgentsInfo {
  const head = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? "";
  return {
    profile: field(head, "profile"),
    layer: field(head, "layer"),
    kind: field(head, "kind"),
    legacy: listSection(text, "Legacy"),
    adapters: listSection(text, "Adapters"),
    entries: listSection(text, "Entry"),
    pure: listSection(text, "Pure")
  };
}
