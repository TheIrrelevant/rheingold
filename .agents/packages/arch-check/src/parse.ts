/*
 * ---metadata---
 * type: library-source
 * @description: Import parser of arch-check: strips comments outside strings, then lists every import / re-export with its specifier, imported names and whether it is type-only (erased at runtime). Pure.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (rheingold pilot S1b)
 */

/** One import or re-export of a source file. `names` are the imported (or re-exported) names; `*` for a namespace or star. */
export type ImportRef = {
  spec: string;
  kind: "import" | "export" | "dynamic";
  names: string[];
  typeNames: string[];
  typeOnly: boolean;
};

/** Source text without comments; strings and template literals are kept, so a glob such as "src/**" inside a string survives. */
export function stripComments(text: string): string {
  let out = "";
  let i = 0;
  let quote = "";
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") {
        out += next ?? "";
        i += 2;
        continue;
      }
      if (c === quote) quote = "";
      i += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      quote = c;
      out += c;
      i += 1;
      continue;
    }
    if (c === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i += 1;
      continue;
    }
    if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      const cut = end < 0 ? text.length : end + 2;
      out += text.slice(i, cut).replace(/[^\n]/g, " ");
      i = cut;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** Names of an import / export clause: `X`, `{ a, type B, c as d }`, `* as ns`, `*`. */
function clauseNames(clause: string): { names: string[]; typeNames: string[] } {
  const names: string[] = [];
  const typeNames: string[] = [];
  const braces = /\{([\s\S]*)\}/.exec(clause);
  const outside = braces ? clause.replace(braces[0], " ") : clause;
  for (const part of outside.split(",").map((p) => p.trim()).filter(Boolean)) {
    names.push(part.startsWith("*") ? "*" : "default");
  }
  for (const raw of (braces?.[1] ?? "").split(",").map((p) => p.trim()).filter(Boolean)) {
    const isType = /^type\s+/.test(raw);
    const name = raw.replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
    names.push(name);
    if (isType) typeNames.push(name);
  }
  return { names, typeNames };
}

const STATEMENT = /(?:^|[;\n}])\s*(import|export)\s+(type\s+)?(?:([^;'"=]*?)\s*from\s*)?(['"])([^'"\n]+)\4/g;
const DYNAMIC = /\bimport\(\s*(['"])([^'"\n]+)\1\s*\)/g;

/** Every import, re-export and literal dynamic import of a source text. */
export function parseImports(text: string): ImportRef[] {
  const code = stripComments(text);
  const found: ImportRef[] = [];
  for (const m of code.matchAll(STATEMENT)) {
    const kind = m[1] as "import" | "export";
    const clause = m[3];
    // `export const x = ...` never reaches here (no `from`); a bare `export "x"` is not valid, skip it.
    if (kind === "export" && clause === undefined) continue;
    const { names, typeNames } = clause === undefined ? { names: [], typeNames: [] } : clauseNames(clause);
    const wholeType = Boolean(m[2]);
    const typeOnly = wholeType || (names.length > 0 && typeNames.length === names.length);
    found.push({ spec: m[5], kind, names, typeNames: wholeType ? names : typeNames, typeOnly });
  }
  for (const m of code.matchAll(DYNAMIC)) {
    found.push({ spec: m[2], kind: "dynamic", names: ["*"], typeNames: [], typeOnly: false });
  }
  return found;
}

/** Reads of the current time: `new Date()` without arguments or `Date.now()`. Date arithmetic on given values is not counted. */
export function nowReads(text: string): number {
  const code = stripComments(text);
  return (code.match(/\bnew\s+Date\s*\(\s*\)|\bDate\.now\s*\(/g) ?? []).length;
}

/** True when the file holds only re-exports (and type re-exports): the surface rule of an `index.ts`. */
export function onlyReExports(text: string): boolean {
  const code = stripComments(text).replace(STATEMENT, "\n").trim();
  return code.replace(/[;\s]/g, "") === "";
}
